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

- Dark mode (`docs/changes/dark-mode/`): a theme choice (now in the user menu), remembered in the browser and applied before first paint. Every colour is a token with a light and a dark value in `frontend/src/styles.css`; charts read the same variables. Screenshots of the dashboard and the pipeline in both modes are in `docs/changes/dark-mode/`.

- Multi-user (`docs/changes/multi-user/`): Postgres on Supabase through `DATABASE_URL` (SQLite only in tests), migrations at start-up (`backend/migrations/`), Supabase Auth sign-in with email and password (plain `fetch`, no client library), the backend verifies the token on every `/api` route (`backend/app/auth.py`), each organization, contact, deal and activity records who added and last changed it, a top-bar search (`GET /api/search`), a user menu under the initials with Light, Dark and System, and the built app served by FastAPI on one port (`npm run serve`, `render.yaml`).

## Test results

- pytest: `backend/tests/`, including `test_auth.py` (every route refuses without a good token, found by walking the app's schema), `test_authorship.py`, `test_search.py`, `test_migrations.py`, `test_settings.py` and `test_frontend.py`
- Vitest: `frontend/src/lib/*.test.ts` (money, dates, tables, pipeline, theme choice and contrast, auth session, author lines, search rows, initials, the Vite prefix list)
- Playwright (Chrome): `e2e/`, signed in through a stand-in for Supabase Auth (`e2e/fake_auth.py`): `1` to `6` as before, `7-console` (every screen and the sign-in screen, both modes), `8-dark-mode` (the user menu), `9-sign-in`, `10-search`, `11-authorship`

## Next

By hand, because `.env` is off limits to the agent: add a user in Supabase's dashboard, fill `.env` (see below), run `npm run seed -- --yes`, `npm run dev` and sign in; then `npm run serve` to check the built app the way Render runs it (multi-user criterion 6). After that, criterion 8 of the MVP: walk every screen and action in a real browser, compare each screen to the brand by eye (use `e2e/screenshots/` as a start), and check the console. Then fix whatever turns up.

## How to run the app

Once, after a fresh checkout:

```
npm install
uv sync
```

Then copy `.env.example` to `.env` and fill in `DATABASE_URL` (use Supabase's **pooler** string: Render's free plan cannot reach the direct address), `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Add the people who may sign in in Supabase's dashboard (Authentication, Users). The project must use Supabase's asymmetric JWT signing keys, because the backend checks tokens against the project's JWKS address. `npm run dev`, `serve` and `seed` read `.env`; the tests and `npm run check` never do.

Then, from the repo root:

| Command | What it does |
|---|---|
| `npm run dev` | Starts the API (`127.0.0.1:8000`) and the web app (`http://localhost:5173`) with the settings from `.env`. The API runs the migrations first. Open the web address and sign in. Needs an internet connection. |
| `npm run serve` | Builds the frontend and serves it with the API on `http://127.0.0.1:8000`, the way Render runs it. |
| `npm run seed` | Deletes all data and loads the sample data again, in the database `.env` points to (the whole team's data in Supabase). Against Postgres it prints the database and stops unless run as `npm run seed -- --yes`. Run it with the app stopped. The app never loads sample data by itself. |
| `npm test` | Vitest, then pytest, then Playwright. Uses its own SQLite database (`e2e/.data/e2e.db`), ports (8101 API, 8103 sign-in stand-in, 5273 web) and a fixed "today" (2026-06-15). Needs no `.env` and never contacts Supabase. |
| `npm run check` | Prettier, ESLint, ruff, complexity limit 15, tsc, ty, gitleaks, then `npm test` with at least 80% unit coverage (frontend: `src/lib` only; backend: `backend/app`). Fails if any step fails. |
| `npm run check:quick` | The same without the Playwright tests. This is what CI (`.github/workflows/ci.yml`) runs on every push, so CI does not run the end-to-end tests. Run `npm run check` locally before merging. |
| `npm run format` | Fixes formatting with Prettier and ruff format. |

## Notes and deviations

- Sample data: the spec asks for 9 won deals and also "a few in every month". Nine deals cannot fill twelve months, so they sit in 7 of the 12 months and the others are zero (the chart zero-fills them). The seed produces 71 activities (the spec says about 70).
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
- Multi-user: the old `data/accountable.db` is no longer opened. The first `npm run dev` after this change fails until `.env` is filled in. The data in that file is not moved.
- The test sign-in is switched on by `ACCOUNTABLE_TEST_AUTH=<signing key>`: its value is the key that signs the stand-in's tokens (HS256), so the app holds no test key of its own. The app refuses to start when it is set next to `SUPABASE_URL` or `DATABASE_URL`.
- The interactive API docs (`/api/docs`, `/api/openapi.json`) are switched off, so every address under `/api` needs sign-in. The pytest that walks every route reads the app's schema with `app.openapi()`.
- Migration 0002 adds the author columns with `ALTER TABLE` text, the one place raw SQL is used: SQLAlchemy Core has no add-column statement and Alembic was left out on purpose.
- Foreign keys are now declared (in migration 0001 and `db.py`). SQLite ignores them; Postgres enforces them. The delete rules already remove children first, but this has not been run against a real Postgres from here.
- `render.yaml` assumes Render's Python runtime has Node for the frontend build. Not tried from here.
- Two `serve.py` test servers can be left running if a Playwright run is killed; they hold `e2e/.data/e2e.db` and the next run fails with a PermissionError. Stop them (`e2e/serve.py`, `e2e/fake_auth.py`, the Vite server) and run again.
- Several tabs: a tab re-reads the saved session before renewing and follows the `storage` event, so one tab's renewal or Sign out reaches the others. The sign-in stand-in now rotates refresh tokens and refuses a used one. (Independent review, finding 1.)
