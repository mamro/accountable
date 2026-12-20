# Plan: dark mode

Written from the reviewed draft. Phases below are in build order.

## Files that change

- `frontend/src/styles.css`: the `@theme` block keeps the light values. A `[data-theme="dark"]` block overrides the same variables. Hard-coded colours become tokens: `#fff` in `.btn-secondary`, `.field-input` and `.ring-grey`, and the `.btn-primary:hover` and `.btn-danger:hover` colours.
- New tokens for what is hard-coded today: `on-accent`, `on-success`, `on-error` (text on filled surfaces), `accent-hover`, `error-hover`, `shadow-panel`, `overlay`, and `series-2` / `series-3` for the chart neutrals.
- `frontend/index.html`: a small inline script in `<head>` reads the saved choice and sets `data-theme` on `<html>` before first paint. It falls back to light if storage is missing or unreadable.
- `frontend/src/lib/theme.ts` (new): read, save and apply the mode, with the storage key in one place. Pure functions so Vitest can test them.
- `frontend/src/components/ThemeToggle.tsx` (new): one button, with a visible label such as "Switch to dark mode", a sun or moon icon, and the shared focus ring.
- `frontend/src/components/Icon.tsx`: add sun and moon icons.
- `frontend/src/components/Shell.tsx`: put the toggle under the product name and tagline. Replace `hover:bg-white/70` with a token.
- `frontend/src/components/Check.tsx`: replace `bg-white` and `text-white` with tokens.
- `frontend/src/components/Dialog.tsx`: the overlay uses the `overlay` token. The dialog panel uses the raised-surface (callout) colour in dark mode, as the spec says.
- `frontend/src/routes/Pipeline.tsx`: the error message and the drag preview (`bg-white`, `shadow-lg`) use tokens.
- `frontend/src/routes/Dashboard.tsx`: the `RUST`, `SLATE` and axis hex strings are replaced by `var(--color-…)` references, so Recharts follows the mode with no JavaScript colour table. The funnel and stage bars already use inline styles and get the same treatment.
- `frontend/src/lib/theme.test.ts` (new): Vitest tests.
- `e2e/8-dark-mode.spec.ts` (new): Playwright tests. `e2e/7-console.spec.ts` gets a dark-mode pass.
- `docs/changes/dark-mode/`: the dashboard and pipeline screenshots in both modes. `docs/STATUS.md` is updated at the end. `docs/spec.md` needs no change; it already describes dark mode.

No backend, API, database or dependency changes. Mode state is a plain attribute plus localStorage, so no new library and no React context are needed.

## Order of work

Phase 1, tokens with no visible change. Move every hard-coded colour into a token, with the light value equal to today's. Run `npm run check:quick` and compare the light screenshots with the current ones. Light mode must be pixel-identical at this point.

Phase 2, dark values. Add the dark block to `styles.css`. Derive the values the brand does not define (accent-text, accent-pale, accent-tint, success-text, success-tint, line-strong, line-pale, series-2, series-3, hover colours) and record each one in this plan. Add a Vitest contrast test over every text-on-surface pair in both modes.

Phase 3, the toggle and persistence. Write `theme.ts`, the inline head script, `ThemeToggle` and the Shell change. Check by hand that a reload shows no flash.

Phase 4, the remaining surfaces. Charts, dialogs and the delete confirmation, error messages, tooltips, pills, the drag preview and the focus ring. Go through every screen in dark mode and fix what still looks light.

Phase 5, tests and proof. Write the e2e tests, extend the console test to both modes, save the four screenshots in `docs/changes/dark-mode/`, run `npm run check`, then update STATUS.

## Derived dark values (recorded in Phase 2)

All checked against their surfaces by the contrast test in `theme.test.ts`.

- accent-text `#75D5E8` (same as accent; 8.9 on surface), accent-tint `#1B3A47` (accent-text on it 7.1, muted on it 4.7), accent-pale `#4A93A3`.
- success-text `#6FC29A` (same as success; 7.0 on surface), success-tint `#1D3F36`.
- line-strong `#8EA5B3`, line-pale `#6F8797` (4.0 on surface, 3.3 on the raised dialog colour). Adjustment: line-pale is lighter than a normal "pale" line so that input borders pass 3:1.
- accent-hover `#5FC4DA` and error-hover `#E57A69`, with `#0D1922` text on them (8.8 and 6.2).
- series-2 `#8EA5B3` (6.9 on page). series-3 was left out: no chart uses a third neutral today.
- on-accent, on-success, on-error `#0D1922` (the contrast adjustment from the first risk below).
- raised: a new token, `#FFFFFF` in light, `#203644` in dark. Dialogs use it, which keeps light mode unchanged.
- overlay `rgba(0, 0, 0, 0.6)` in dark. In light it is the same blend the old `bg-callout/40` produced.
- shadow-panel and shadow-lifted (drag preview) are heavier in dark.

## Deviations found while building

- Two light-mode pairs fall short of 4.5:1 today: error text on the bare page (4.2) and success-text on success-tint (4.3). Light mode must not change, so the contrast test holds those two to the rule in dark only. Neither is used in light mode today: error text sits on panels, and success-tint is unused.
- The dashboard caption "Value (Rust) against expected revenue (Slate)" named colours that are wrong in dark mode. It now reads "Value (larger bar) against expected revenue (smaller bar)". This is the one visible light-mode text change besides the toggle.
- The Vitest config lets `styles.css?raw` through so the contrast test can read the tokens as text.

## Risks

- Pills fail contrast in dark mode. Won, Lost and Late use white text on the fill. White on `#6FC29A` is 2.1:1. The dark text `#0D1922` gives 8.4:1 on green and 7.3:1 on red. So `on-success` and `on-error` become dark in dark mode. This is the main "contrast wins" adjustment.
- Brand values I already checked against their surfaces pass AA: ink on page 16.0, body on surface 9.1, muted on surface 5.8, muted on callout 4.9, accent on surface 8.9, success 7.0, error 6.1. Muted on callout is the tightest pair, so it gets a test.
- The hairline `#2A4556` on surface is only 1.5:1. That is fine for card edges, which carry no meaning. Form inputs and checkboxes are controls, so they use a lighter `line-strong` derived to reach 3:1 or more (`#6F8797` gives 4.0). That counts as an adjustment and gets recorded.
- Flash of the wrong mode. The inline script must be synchronous and in `<head>`. Vite keeps inline scripts, but the e2e test must prove it by checking `data-theme` before the app loads.
- Recharts reads colours as attributes. Most SVG attributes accept `var(--…)`, but the Recharts tooltip and cursor props need checking. If one does not work, the fallback is to read computed values from CSS in a small hook, which is a last resort.
- The e2e fixtures share one browser profile per test. Each test starts with empty storage, which gives the "first visit is light" case for free. The reset must not clear the saved mode inside the reload test.
- The toggle adds height to the sidebar, so nav items move down. The existing screenshot-based checks and any test that clicks by position need a look.
- Safe storage access: a browser that blocks localStorage must not break the app. The mode simply isn't remembered.

## Proof

Vitest (`frontend/src/lib/theme.test.ts`, inside the 80% coverage gate):
- Reading the saved mode returns light when nothing is saved, when the value is unknown, and when storage throws.
- Saving then reading returns the same mode; toggling flips light to dark and back.
- Applying a mode sets the `data-theme` attribute and the toggle label text.
- Contrast: each text-on-surface pair meets 4.5:1 (3:1 for large text and control edges) in both modes, computed from the tokens in `styles.css`.

Playwright (`e2e/8-dark-mode.spec.ts`):
- A first visit is light, with the label "Switch to dark mode" on the toggle.
- Clicking the toggle makes the page dark: `data-theme` is `dark`, the page background is `#0D1922`, and the label reads "Switch to light mode". Clicking again returns to light.
- The choice survives a reload, and `data-theme` is already `dark` at `domcontentloaded`, before the app mounts (no flash).
- The toggle is reachable by Tab, shows a focus ring, and works with Enter and Space.
- The toggle is on every section: dashboard, organizations, contacts, deals, pipeline.
- In dark mode: a dialog, the delete confirmation, a pill and a pipeline card render with dark tokens (checked by computed colours, not pixels).
- `7-console.spec.ts`: every screen in both modes has no console errors or warnings, with a screenshot of each.
- Screenshots of the dashboard and the pipeline in both modes go to `docs/changes/dark-mode/`, and I look at them myself.

Final gates: `npm run check` passes, light screenshots match the Phase 1 baseline except for the toggle and the lower nav, and `docs/STATUS.md` is updated.
