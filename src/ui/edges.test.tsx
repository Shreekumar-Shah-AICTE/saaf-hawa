/** Edge paths of the page: a pending location, an unknown option, unticking, a next-day cleanest hour, unmounting mid-plan. */
import { fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { DELHI_AIR } from '../../shared/test/fixtures.js';
import { jsonResponse, mockFetch, untilAborted } from '../test/ai.js';
import { AirCard } from './AirCard.js';
import { App } from './App.js';
import { Choice } from './fields.js';

describe('page edge paths', () => {
  it('shows "Finding you…" and disables the button while the browser looks up the position', async () => {
    Object.defineProperty(navigator, 'geolocation', {
      value: { getCurrentPosition: vi.fn() },
      configurable: true,
    });
    render(<App />);
    await userEvent.click(screen.getByRole('button', { name: 'Use my location' }));
    expect(screen.getByRole('button', { name: 'Finding you…' })).toBeDisabled();
  });

  it('ignores a select value that is not one of its options', () => {
    const onPick = vi.fn();
    render(
      <Choice
        id="pick"
        label="Pick"
        options={['a', 'b']}
        labels={{ a: 'A', b: 'B' }}
        value="a"
        onPick={onPick}
      />,
    );
    fireEvent.change(screen.getByLabelText('Pick'), { target: { value: 'zzz' } });
    expect(onPick).not.toHaveBeenCalled();
  });

  it('unticks a household member', async () => {
    render(<App />);
    const child = screen.getByRole('checkbox', { name: 'Child under 12' });
    await userEvent.click(child);
    expect(child).not.toBeChecked();
  });

  it('edits the commute distance and office days', async () => {
    render(<App />);
    await userEvent.selectOptions(screen.getByLabelText('Usual commute'), 'two-wheeler');
    const km = screen.getByLabelText('One way, km');
    const days = screen.getByLabelText('Days a week');
    await userEvent.clear(km);
    await userEvent.type(km, '12');
    await userEvent.clear(days);
    await userEvent.type(days, '3');
    expect(km).toHaveValue(12);
    expect(days).toHaveValue(3);
  });

  it('says "tomorrow" when the cleanest hour is on the next day', () => {
    const air = { ...DELHI_AIR, observedAt: '2026-11-29T21:00' };
    const cleanest = { ...DELHI_AIR.hours[0]!, time: '2026-11-30T15:00', aqi: 110 };
    render(<AirCard air={air} place="Delhi" parts={[]} cleanest={cleanest} />);
    const card = within(screen.getByRole('region', { name: 'Air in Delhi now' }));
    expect(card.getByText(/Cleanest hour ahead/)).toHaveTextContent('3 pm tomorrow');
  });

  it('stops quietly when the page closes while the plan is being made', async () => {
    mockFetch((url, init) =>
      url === '/api/air'
        ? jsonResponse({ ok: true, data: DELHI_AIR, model: 'open-meteo' })
        : untilAborted(url, init),
    );
    const { unmount } = render(<App />);
    await userEvent.click(screen.getByRole('button', { name: 'Make today’s plan' }));
    expect(await screen.findByRole('region', { name: 'Air in Delhi now' })).toBeInTheDocument();
    unmount();
    expect(screen.queryByRole('region', { name: 'Air in Delhi now' })).not.toBeInTheDocument();
  });
});
