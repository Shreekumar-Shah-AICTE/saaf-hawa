import { expect, test } from '@playwright/test';
import { aiAnswers, aiUnavailable, airLive, expectNoAxeViolations, watchCsp } from './helpers.js';

test('the Delhi parent gets live air and a rules plan with no AI, no CSP or axe problems', async ({
  page,
}) => {
  const violations = await watchCsp(page);
  await airLive(page);
  await aiUnavailable(page);
  await page.goto('/');
  await expectNoAxeViolations(page);
  await page.getByRole('button', { name: 'Make today’s plan' }).click();
  await expect(page.getByRole('heading', { name: 'Today’s plan' })).toBeFocused();
  await expect(page.getByRole('region', { name: 'Air in Delhi now' })).toContainText('365');
  await expect(page.getByText(/AI is not available right now/)).toBeVisible();
  await expect(page.getByText('Keep evening play indoors for the children')).toBeVisible();
  await expectNoAxeViolations(page);
  expect(violations).toEqual([]);
});

test('a checked AI plan names the model and answers the question', async ({ page }) => {
  await airLive(page);
  await aiAnswers(page, 'plan', {
    headline: 'Morning AQI near 343: walk at 3 pm instead.',
    picks: [
      { id: 'shift-outdoor-time', why: 'The air is cleanest at 3 pm.' },
      { id: 'purifier-bedroom', why: 'Clean air where he sleeps.' },
      { id: 'windows-timing', why: 'Air the flat at 3 pm only.' },
    ],
    answer: 'Skip the 6 am walk today; 3 pm is the cleanest hour.',
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Delhi grandparents, asthma and a morning walk' }).click();
  await expect(page.getByText(/AI suggestion by Gemini \(gemini-test\)/)).toBeVisible();
  await expect(
    page.getByText('Skip the 6 am walk today; 3 pm is the cleanest hour.'),
  ).toBeVisible();
  await expect(
    page.getByText('Keep the reliever inhaler and doctor’s action plan at hand'),
  ).toBeVisible();
});

test('the keyboard reaches the form, starting with the skip link', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to the planner' });
  await expect(skip).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('button', { name: /Delhi parent/ })).toBeFocused();
});

test('every control is at least 44 px tall', async ({ page }) => {
  await page.goto('/');
  const small = await page
    .locator('button, select, input, textarea, label.check')
    .evaluateAll((nodes) =>
      nodes
        .filter(
          (node) =>
            node.getBoundingClientRect().height < 44 && node.closest('label.check') === null,
        )
        .map((node) => node.outerHTML.slice(0, 60)),
    );
  expect(small).toEqual([]);
});
