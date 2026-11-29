import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { DELHI_AIR } from '../../shared/test/fixtures.js';
import { aiDown, jsonResponse, mockFetch, untilAborted } from '../test/ai.js';
import { App, queryFor } from './App.js';
import { clampInput } from './fields.js';
import { sourceText } from './PlanView.js';
import { statusText } from './Results.js';
import { HERE } from './useHere.js';
import { PRESETS } from './presets.js';

const AI_PICKS = {
  headline: 'Evening AQI near 372: move play to 3 pm.',
  picks: [
    { id: 'shift-outdoor-time', why: 'The air is cleanest at 3 pm.' },
    { id: 'no-coils-incense', why: 'Coil smoke adds to the smog indoors.' },
    { id: 'metro-bus', why: 'Fewer cars in the smog.' },
  ],
  answer: 'Keep play indoors this evening; 3 pm is the cleanest hour today.',
};

type Plan = () => Promise<Response>;

/** Routes the two API calls: live air for Delhi, and the plan answer given. */
function api(
  plan: Plan = aiDown,
  air: Plan = () => jsonResponse({ ok: true, data: DELHI_AIR, model: 'open-meteo' }),
) {
  return mockFetch((url) => (url === '/api/air' ? air() : plan()));
}

const makePlan = () => userEvent.click(screen.getByRole('button', { name: 'Make today’s plan' }));
const steps = () =>
  within(screen.getByRole('region', { name: 'Today’s plan' }))
    .getAllByRole('heading', { level: 4 })
    .map((heading) => heading.textContent);

describe('Saaf Hawa page', () => {
  it('has a skip link, landmarks, one h1 and labelled fields', () => {
    render(<App />);
    expect(screen.getByRole('link', { name: 'Skip to the planner' })).toHaveAttribute(
      'href',
      '#main',
    );
    expect(screen.getByRole('banner')).toBeInTheDocument();
    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('contentinfo')).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 1 })).toHaveLength(1);
    for (const label of ['City', 'Usual commute', 'Cooking fuel', 'Your question (optional)']) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
    expect(screen.getByRole('checkbox', { name: 'Child under 12' })).toBeChecked();
  });

  it('shows live air with source and time, then a checked AI plan, and moves focus', async () => {
    api(() => jsonResponse({ ok: true, data: AI_PICKS, model: 'gemini-test' }));
    render(<App />);
    await makePlan();
    expect(await screen.findByRole('heading', { name: 'Today’s plan' })).toHaveFocus();
    const air = within(screen.getByRole('region', { name: 'Air in Delhi now' }));
    expect(air.getByText('365')).toBeInTheDocument();
    expect(air.getByText(/AQI · Very poor/)).toBeInTheDocument();
    expect(air.getByText(/Source: Open-Meteo Air Quality API/)).toBeInTheDocument();
    expect(air.getByText(/Cleanest hour ahead/)).toHaveTextContent('3 pm (AQI 133)');
    expect(screen.getByText(/AI suggestion by Gemini \(gemini-test\)/)).toBeInTheDocument();
    expect(screen.getByText(AI_PICKS.answer)).toBeInTheDocument();
    expect(steps()).toEqual(
      expect.arrayContaining([
        'Keep evening play indoors for the children',
        'Swap outdoor exercise for an indoor session',
        'Move outdoor time to the cleanest hour',
      ]),
    );
    expect(screen.getByText('The air is cleanest at 3 pm.')).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent(/^Plan ready: \d+ steps\.$/);
  });

  it('uses the built-in rules when the AI is down or wrong, and says why', async () => {
    api();
    render(<App />);
    await makePlan();
    expect(await screen.findByText(/AI is not available right now/)).toBeInTheDocument();
    expect(steps()).toHaveLength(6);
    api(() =>
      jsonResponse({
        ok: true,
        data: { ...AI_PICKS, picks: [{ id: 'fly-away', why: 'x' }, ...AI_PICKS.picks] },
        model: 'gemini-test',
      }),
    );
    await makePlan();
    expect(await screen.findByText(/answer failed our checks/)).toBeInTheDocument();
  });

  it('makes no plan when live air is unavailable', async () => {
    api(aiDown, () => jsonResponse({ ok: false, error: 'down', fallback: false }, 502));
    render(<App />);
    await makePlan();
    expect(await screen.findByRole('status')).toHaveTextContent(/Live air data is unavailable/);
    expect(screen.queryByRole('region', { name: 'Today’s plan' })).not.toBeInTheDocument();
  });

  it('runs a sample household in one tap and edits the form', async () => {
    const fetchMock = api();
    render(<App />);
    const elders = PRESETS[1];
    await userEvent.click(screen.getByRole('button', { name: elders?.label ?? '' }));
    expect(await screen.findByText(/Keep the reliever inhaler/)).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: 'Asthma, COPD or a heart condition' }),
    ).toBeChecked();
    await userEvent.selectOptions(screen.getByLabelText('Usual commute'), 'metro');
    expect(screen.getByLabelText('One way, km')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('checkbox', { name: 'We have an air purifier' }));
    expect(screen.getByRole('checkbox', { name: 'We have an air purifier' })).not.toBeChecked();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('cancels a pending request when the page goes away', async () => {
    const fetchMock = mockFetch(untilAborted);
    const { unmount } = render(<App />);
    await makePlan();
    expect(screen.getByRole('status')).toHaveTextContent('Fetching live air readings…');
    expect(screen.getByRole('button', { name: 'Checking the air…' })).toBeDisabled();
    const first = fetchMock.mock.calls[0]?.[1].signal;
    unmount();
    expect(first?.aborted).toBe(true);
    await act(() => Promise.resolve());
  });

  it('words the status and source lines, clamps numbers and resolves places', () => {
    expect(statusText({ status: 'idle' })).toBe('');
    expect(sourceText('cache', null)).toMatch(/same request earlier this hour/);
    expect(sourceText(null, null)).toBe('Chosen by the built-in rules.');
    expect(clampInput('120', 80, false)).toBe(80);
    expect(clampInput('-3', 80, false)).toBe(0);
    expect(clampInput('abc', 7, true)).toBe(0);
    expect(clampInput('4.6', 7, true)).toBe(5);
    const base = PRESETS[0]?.profile;
    if (base === undefined) return;
    expect(queryFor(base, null)).toEqual({ lat: 28.6139, lon: 77.209 });
    expect(queryFor({ ...base, place: HERE }, null)).toBeNull();
    expect(queryFor({ ...base, place: 'Atlantis' }, null)).toBeNull();
  });
});
