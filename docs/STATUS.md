# Status

The MVP described in `docs/changes/mvp/plan.md` is built, with all automated tests passing. The manual check (intent criterion 8) is not done yet.

## Done

- Phase 1, skeleton: npm workspace, FastAPI app, Vite app, `npm run dev`, `npm test`, bundled fonts, brand tokens, shell and nav.
- Phase 2, data layer: tables, rules, seed, `npm run seed`, `GET /api/meta`.
- Phase 3, organizations, contacts, deals: API, validation, tables with search and sort, forms, delete confirmations with counts, detail pages, contact status filter.
- Phase 4, activities and timelines: activity API, log and edit forms, timelines, follow-up done checkbox, automatic stage-change entries.
- Phase 5, pipeline: move endpoint, board, drag and drop with mouse and keyboard, optimistic update with rollback, live totals, add deal in a column, late cards.
- Phase 6, dashboard: dashboard endpoint and the layout of mockup B.
- Phase 7, polish and proof: Playwright suite written and passing, console-clean check, screenshots of every screen in `e2e/screenshots/`.

- Dark mode (`docs/changes/dark-mode/`): a toggle at the top of the sidebar, remembered in the browser and applied before first paint. Every colour is a token with a light and a dark value in `frontend/src/styles.css`; charts read the same variables. Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`.

## Test results

- pytest: 47 tests, `backend/tests/`
- Vitest: `frontend/src/lib/lib.test.ts` and `theme.test.ts` (saved mode, toggle, contrast of every text-on-surface pair in both modes)
- Playwright (Chrome): `e2e/`, one file per intent criterion 1 to 7, plus `8-dark-mode.spec.ts`; the console test runs in both modes

## Next

Criterion 8 by hand: walk every screen and action in a real browser, compare each screen to the brand by eye (use `e2e/screenshots/` as a start), and check the console. Then fix whatever turns up.

## How to run the app

Once, after a fresh checkout:

```
npm install
uv sync
```

Then, from the repo root:

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API (`127.0.0.1:8000`) and the web app (`http://localhost:5173`). Open the web address. The database at `data/accountable.db` is created and filled with sample data when missing. |
| `npm run seed` | Deletes all data and loads the sample data again. Destructive, asks nothing. Run it with the app stopped. |
| `npm test` | Vitest, then pytest, then Playwright. Uses its own database (`e2e/.data/e2e.db`), ports (8101, 5273) and a fixed "today" (2026-06-15). Never touches `data/accountable.db`. |
| `npm run check` | Prettier, ESLint, ruff, complexity limit 15, tsc, ty, gitleaks, then `npm test` with at least 80% unit coverage (frontend: `src/lib` only; backend: `backend/app`). Fails if any step fails. |
| `npm run check:quick` | The same without the Playwright tests. This is what CI (`.github/workflows/ci.yml`) runs on every push, so CI does not run the end-to-end tests. Run `npm run check` locally before merging. |
| `npm run format` | Fixes formatting with Prettier and ruff format. |

## Notes and deviations

- Sample data: the spec asks for 9 won deals and also "a few in every month". Nine deals cannot fill twelve months, so they sit in 7 of the 12 months and the others are zero (the chart zero-fills them). The seed produces 71 activities (the spec says about 70).
- `data/accountable.db` and `e2e/.data/e2e.db` from an earlier attempt used different table names. They were not touched. The app adds its own tables to the same file and loads the sample data into them. Delete the file for a clean start.
- "A deal's probability or close date counts as set by hand" when the request carries a value that differs from the stored one. A request that repeats the stored value, together with a stage change, gets the new stage's default.
- The e2e restart check starts a second API process on the same database file and reads the data back. It does not stop and restart the main test server.
- The e2e suite has a test-only endpoint, `POST /api/_e2e/reset`, which exists only when `ACCOUNTABLE_E2E=1`.
- Drag and drop: cards do not slide aside while dragging. The drop place is read from where the pointer is let go; the keyboard path uses the library's own placement. The board scrolls sideways near its edge, as the library does by default.
- `uv run pytest` fails on this machine ("trampoline failed to canonicalize script path"), so the scripts use `uv run python -m pytest`.
- Stage defaults are defined once in `backend/app/rules.py` and reach the frontend through `GET /api/meta`.
- `@hookform/resolvers` must be v5 to work with zod 4. v3 throws a raw `ZodError` on invalid input, so no validation message shows. If a form stops showing errors after a dependency change, delete `frontend/node_modules/.vite` (Vite's cache does not notice the root lockfile changing).
- The seed never stamps a stage-change activity at or after "now" (a Won deal that closes later this month used to push its entry to the top of recent activity).
- Frontend unit coverage counts `frontend/src/lib` only. The components and routes are covered by the Playwright tests, not by Vitest.
- `DataTable.tsx` disables `react-hooks/incompatible-library` on its one `useReactTable()` call: the rule is about React Compiler, which the project doesn't use.
