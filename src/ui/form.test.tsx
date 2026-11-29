import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DELHI_AIR, PARENT } from '../../shared/test/fixtures.js';
import { aiDown, jsonResponse, mockFetch } from '../test/ai.js';
import { AirCard } from './AirCard.js';
import { App } from './App.js';
import { statusText } from './Results.js';

type Found = (position: { coords: { latitude: number; longitude: number } }) => void;

/** A browser position API that answers with the given place, or refuses. */
function stubLocation(coords: { latitude: number; longitude: number } | null) {
  const getCurrentPosition = vi.fn((found: Found, failed: () => void) => {
    if (coords === null) failed();
    else found({ coords });
  });
  Object.defineProperty(navigator, 'geolocation', {
    value: { getCurrentPosition },
    configurable: true,
  });
  return getCurrentPosition;
}

/** The JSON body of a recorded fetch call. */
const sent = (init: RequestInit | undefined): unknown =>
  JSON.parse(typeof init?.body === 'string' ? init.body : 'null');

const airThenDown = () =>
  mockFetch((url) =>
    url === '/api/air'
      ? jsonResponse({ ok: true, data: DELHI_AIR, model: 'open-meteo' })
      : aiDown(),
  );

describe('Household form', () => {
  it('edits every section and sends exactly what the form shows', async () => {
    const fetchMock = airThenDown();
    render(<App />);
    await userEvent.selectOptions(screen.getByLabelText('City'), 'Lucknow');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Someone over 60' }));
    await userEvent.selectOptions(screen.getByLabelText('Usual commute'), 'bus');
    await userEvent.clear(screen.getByLabelText('One way, km'));
    await userEvent.type(screen.getByLabelText('One way, km'), '8');
    await userEvent.clear(screen.getByLabelText('Days a week'));
    await userEvent.type(screen.getByLabelText('Days a week'), '4');
    await userEvent.selectOptions(
      screen.getByLabelText('Regular outdoor exercise or play'),
      'morning',
    );
    await userEvent.selectOptions(screen.getByLabelText('Cooking fuel'), 'biomass');
    await userEvent.clear(screen.getByLabelText('Your question (optional)'));
    await userEvent.type(screen.getByLabelText('Your question (optional)'), 'Is a walk safe?');
    await userEvent.selectOptions(screen.getByLabelText('Language for advice'), 'hi');
    await userEvent.click(screen.getByRole('button', { name: 'Make today’s plan' }));
    await screen.findByRole('heading', { name: 'Today’s plan' });
    const [, init] = fetchMock.mock.calls[1] ?? [];
    expect(sent(init)).toMatchObject({
      profile: {
        place: 'Lucknow',
        members: ['child', 'senior'],
        commute: 'bus',
        commuteKm: 8,
        officeDays: 4,
        outdoor: 'morning',
        fuel: 'biomass',
        note: 'Is a walk safe?',
        language: 'hi',
      },
    });
    expect(screen.getByRole('region', { name: 'Air in Lucknow now' })).toBeInTheDocument();
  });

  it('uses the browser position inside India and plans for it', async () => {
    stubLocation({ latitude: 19.07, longitude: 72.88 });
    const fetchMock = airThenDown();
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }));
    expect(screen.getByLabelText('City')).toHaveValue('My location');
    await userEvent.click(screen.getByRole('button', { name: 'Make today’s plan' }));
    await screen.findByRole('heading', { name: 'Today’s plan' });
    expect(sent(fetchMock.mock.calls[0]?.[1])).toEqual({
      lat: 19.07,
      lon: 72.88,
    });
  });

  it('explains when the position is outside India or not shared', async () => {
    stubLocation({ latitude: 51.5, longitude: -0.12 });
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }));
    expect(screen.getByRole('alert')).toHaveTextContent('outside India');
    expect(screen.getByLabelText('City')).toHaveValue('Delhi');
    stubLocation(null);
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }));
    expect(screen.getByRole('alert')).toHaveTextContent('Location is not available');
  });
});

describe('Air card', () => {
  it('shows the reading without a day view when the source sent no forecast', () => {
    render(<AirCard air={{ ...DELHI_AIR, hours: [] }} place="Delhi" parts={[]} cleanest={null} />);
    const card = within(screen.getByRole('region', { name: 'Air in Delhi now' }));
    expect(card.getByRole('table', { name: 'Pollutant readings (µg/m³)' })).toBeInTheDocument();
    expect(card.queryByRole('list', { name: 'Air through the day' })).not.toBeInTheDocument();
    expect(card.queryByText(/Cleanest hour ahead/)).not.toBeInTheDocument();
  });

  it('says what is happening while the plan is written', () => {
    expect(statusText({ status: 'planning', air: DELHI_AIR, profile: PARENT })).toBe(
      'Live AQI 365. Writing your plan…',
    );
  });
});
