/**
 * axe-core with the WCAG 2.2 A/AA rule tags on the rendered page in jsdom: the first screen, the planning state
 * and a finished plan. jsdom has no layout, so colour contrast is measured in contrast.test.ts and again by axe
 * in the browser tests (e2e/).
 */
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import axe from 'axe-core';
import { describe, expect, it } from 'vitest';
import { DELHI_AIR } from '../../shared/test/fixtures.js';
import { aiDown, jsonResponse, mockFetch, untilAborted } from '../test/ai.js';
import { App } from './App.js';

const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** Rule ids that fail on the current document, with how many nodes fail each. */
async function axeViolations(): Promise<string[]> {
  const result = await axe.run(document.body, {
    runOnly: { type: 'tag', values: WCAG_TAGS },
    rules: { 'color-contrast': { enabled: false } },
  });
  return result.violations.map(
    (violation) => `${violation.id} (${String(violation.nodes.length)})`,
  );
}

type Plan = (url: string, init: RequestInit) => Promise<Response>;

const liveAir = (plan: Plan) =>
  mockFetch((url, init) =>
    url === '/api/air'
      ? jsonResponse({ ok: true, data: DELHI_AIR, model: 'open-meteo' })
      : plan(url, init),
  );

const makePlan = () => userEvent.click(screen.getByRole('button', { name: 'Make today’s plan' }));

describe('axe-core on the rendered page', () => {
  it('finds no WCAG 2.2 A/AA violations on the first screen', async () => {
    render(<App />);
    expect(await axeViolations()).toEqual([]);
  });

  it('finds none while the plan is being made', async () => {
    liveAir(untilAborted);
    render(<App />);
    await makePlan();
    expect(await screen.findByRole('region', { name: 'Air in Delhi now' })).toBeInTheDocument();
    expect(await axeViolations()).toEqual([]);
  });

  it('finds none once the plan is shown', async () => {
    liveAir(aiDown);
    render(<App />);
    await makePlan();
    expect(await screen.findByRole('heading', { name: 'Today’s plan' })).toHaveFocus();
    expect(await axeViolations()).toEqual([]);
  });
});
