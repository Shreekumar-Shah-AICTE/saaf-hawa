/** Shared steps for the browser tests: stubbed functions, CSP reports and an axe check. */
import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { DELHI_AIR } from '../shared/test/fixtures.js';

/** Answers every air request with the Delhi fixture, so no test reaches the data source. */
export async function airLive(page: Page): Promise<void> {
  await page.route('**/api/air', (route) =>
    route.fulfill({ json: { ok: true, data: DELHI_AIR, model: 'open-meteo' } }),
  );
}

/** Answers every AI request with 503, so the built-in rules answer. */
export async function aiUnavailable(page: Page): Promise<void> {
  await page.route('**/api/ai/**', (route) =>
    route.fulfill({ status: 503, json: { ok: false, error: 'unavailable', fallback: true } }),
  );
}

/** Answers one AI task with checked-looking data from "gemini-test". */
export async function aiAnswers(page: Page, task: string, data: unknown): Promise<void> {
  await page.route(`**/api/ai/${task}`, (route) =>
    route.fulfill({ json: { ok: true, data, model: 'gemini-test' } }),
  );
}

/** Collects Content-Security-Policy violations the page reports. */
export async function watchCsp(page: Page): Promise<string[]> {
  const violations: string[] = [];
  await page.exposeFunction('reportCsp', (text: string) => {
    violations.push(text);
  });
  await page.addInitScript(() => {
    document.addEventListener('securitypolicyviolation', (event) => {
      const report = (window as unknown as { reportCsp: (text: string) => void }).reportCsp;
      report(`${event.violatedDirective} ${event.blockedURI}`);
    });
  });
  return violations;
}

/** Fails with the list of WCAG 2.2 A/AA problems axe-core finds on the page. */
export async function expectNoAxeViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();
  expect(results.violations.map(({ id, nodes }) => `${id}: ${String(nodes.length)}`)).toEqual([]);
}
