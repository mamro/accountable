# Intent: dark mode

## Problem

Accountable only has a light mode, and some people prefer a dark screen.

## Proposed outcome

A dark mode with a toggle on every page, across every section.

## Constraints

- Light mode stays the default, and the app remembers the choice.
- Light mode looks exactly as it does today, apart from the toggle.
- Colors stay in one place, as tokens, with no scattered overrides.
- Text in dark mode meets the same contrast rules as spec.md.
- Charts, dialogs and messages follow the mode too.
- No new dependencies unless the plan makes the case for one.

## Decisions

- The toggle sits at the top of the sidebar, under the product name, so it is on every page. Light mode therefore changes by the toggle only, and the nav sits slightly lower.
- The choice is saved in the browser's own storage, with no backend or database change. It is applied before the first paint so a reload shows no flash of the wrong mode.
- If a dark color from the brand palette fails WCAG AA on its surface, contrast wins: that token is adjusted just enough to pass, and the plan records each change.

## Not in this change

- Following the device's own dark mode setting.
- A layout for phones.

## Success criteria

1. npm run check passes.
2. A new end-to-end test proves that the toggle works and is remembered after a reload.
3. Screenshots of the dashboard and the pipeline in both modes are saved in docs/changes/dark-mode/.
