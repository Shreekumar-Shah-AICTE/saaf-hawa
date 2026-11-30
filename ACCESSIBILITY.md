# Accessibility

Target: **WCAG 2.2 level AA**, on desktop and mobile, in English and Hindi.

## How it is checked

| Check | What it proves | File |
| --- | --- | --- |
| axe-core in the unit tests (WCAG 2.2 A/AA tags) | no violations on the first screen, while a plan is being made, and with a plan shown | `src/ui/a11y.test.tsx` |
| axe-core in a real browser, desktop and mobile | no violations before and after a plan, with real layout (colour contrast included) | `e2e/app.spec.ts`, `e2e/helpers.ts` |
| Contrast measured from the stylesheet | every text pair ≥ 4.5:1, every AQI badge ≥ 4.5:1, focus ring ≥ 3:1; a colour edit that breaks this fails the build | `src/contrast.test.ts` |
| Keyboard order | Tab starts at the skip link, then reaches the form in visual order | `e2e/app.spec.ts` |
| Target size | every control is at least 44 px tall | `e2e/app.spec.ts` |
| Semantics in component tests | landmarks, one `h1`, labelled fields, focus moved to the plan heading | `src/ui/App.test.tsx` |
| Lint | `eslint-plugin-jsx-a11y` recommended rules, zero warnings | `eslint.config.js` |

## Success criteria

| WCAG 2.2 | How the page meets it | Where |
| --- | --- | --- |
| 1.3.1 Info and relationships | landmarks (`header`, `main`, `footer`), one `h1`, `fieldset` + `legend` for every group, `label` for every field, a named readings table | `src/ui/App.tsx`, `src/ui/fields.tsx`, `src/ui/AirCard.tsx` |
| 1.4.1 Use of colour | the AQI band is always written in words next to its colour | `src/ui/AirCard.tsx` |
| 1.4.3 Contrast (minimum) | measured below; tested | `src/styles.css`, `src/contrast.test.ts` |
| 1.4.11 Non-text contrast | field borders use `--muted` (7.48:1), the focus ring `--focus` (6.54:1) | `src/styles.css` |
| 1.4.10 Reflow / 1.4.4 Resize text | mobile-first single column, two columns only from 60 rem; sizes in `rem` | `src/styles.css` |
| 2.1.1 Keyboard | native controls only, no custom key handlers | `src/ui/` |
| 2.4.1 Bypass blocks | "Skip to the planner" link, first in the tab order | `src/ui/App.tsx` |
| 2.4.3 Focus order | when the plan is ready, focus moves to its heading | `src/ui/App.tsx` |
| 2.4.7 Focus visible | 3 px outline on `:focus-visible`; the outline is only removed for `:focus:not(:focus-visible)` | `src/styles.css` |
| 2.5.8 Target size (minimum) | `min-height: 44px` on inputs, selects, buttons and links; tested | `src/styles.css`, `e2e/app.spec.ts` |
| 3.1.1 / 3.1.2 Language | `lang="en"` on the page, `lang="hi"` on every Hindi headline, reason and answer | `index.html`, `src/ui/PlanView.tsx`, `src/ui/Chrome.tsx` |
| 3.3.1 Error identification | location problems are shown as text in a `role="alert"` paragraph | `src/ui/ProfileForm.tsx` |
| 3.3.2 Labels or instructions | every field has a visible label; limits are set on number inputs | `src/ui/fields.tsx` |
| 4.1.2 Name, role, value | native HTML controls with labels | `src/ui/fields.tsx` |
| 4.1.3 Status messages | a polite live region announces each step (getting air, making the plan, done) | `src/ui/Results.tsx` |

Reduced motion is respected (`prefers-reduced-motion` in `src/styles.css`).

## Measured contrast

Ratios from `src/styles.css`, computed with the WCAG 2.2 formula in `src/contrast.test.ts`.

| Text | Background | Ratio |
| --- | --- | --- |
| `--ink` #14212b | `--paper` #ffffff | 16.38 |
| `--muted` #47566a | `--paper` / `--panel` / `--sky` | 7.48 / 7.01 / 6.83 |
| `--brand-ink` #ffffff | `--brand` #0b5563 | 8.42 |
| `--brand-dark` #073b45 | `--paper` | 12.21 |
| `--alert` #8a1c14 | `--paper` | 9.30 |
| white | Good #1e7b34 · Very poor #d62828 · Severe #7d1010 | 5.33 · 5.01 · 10.75 |
| `--ink` | Satisfactory #9ccc4f · Moderate #f2d43d · Poor #f08c1a | 8.71 · 11.12 · 6.61 |
| focus ring `--focus` #b3261e | `--paper` | 6.54 |
