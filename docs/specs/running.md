# Spec: Running it

Part of the Accountable spec. The index is in `docs/spec.md`. Commands and project layout.

## Commands

All at the repo root, as npm scripts, working the same on Mac, Linux and Windows. Setup, once: `npm install` and `uv sync`.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the backend (`uvicorn` on `127.0.0.1:8000`, run through `uv run`) and the frontend (Vite on `localhost:5173`, proxying `/api` to the backend) together, with the output of both in one terminal. The backend runs the migrations against `DATABASE_URL` first. Needs the settings below and an internet connection. Open `http://localhost:5173` and sign in. |
| `npm run serve` | Builds the frontend and serves it with the API from FastAPI on one port, the way Render runs it (see `deployment.md`). |
| `npm run seed` | Deletes all data and loads the sample data again, in whichever database the settings point to, which can be the whole team's data in Supabase. Run it while the app is stopped. Against a SQLite file it asks for no confirmation. Against Postgres (`DATABASE_URL` set) it prints which database it would wipe and stops unless run with `--yes`, so it is documented as destructive. |
| `npm test` | Runs Vitest, pytest and Playwright in turn and fails if any fails. |

The project uses `concurrently` to run two processes in `npm run dev`, and `cross-env` for environment variables, so there is no shell-specific syntax. `docs/STATUS.md` records the one-time setup and these commands.

## Settings

In `.env` at the repo root (git-ignored), read by `npm run dev`, `npm run serve` and `npm run seed`. On Render they are entered in the dashboard.

| Setting | What it is |
|---|---|
| `DATABASE_URL` | The Supabase Postgres connection. Backend only |
| `SUPABASE_URL` | The Supabase project address, for sign-in |
| `SUPABASE_PUBLISHABLE_KEY` | The publishable key. The only key the browser holds |

The tests, `npm run check` and CI need none of them and never contact Supabase. The tests set `ACCOUNTABLE_DB` to a SQLite file of their own.

## Project layout

```
package.json            npm scripts; frontend/ is a workspace
pyproject.toml, uv.lock Python project, at the repo root
backend/app/            main.py (FastAPI, also serves the built frontend), db.py (SQLAlchemy Core tables), rules.py (stage rules, totals),
                        auth.py (token check), seed.py, routes/ (one module per resource, plus search), schemas.py (Pydantic)
backend/migrations/     the database migrations, run at start-up
backend/tests/          pytest
frontend/src/           routes/, components/, api/ (typed client + TanStack Query hooks), lib/ (money, dates, late)
frontend/src/**/*.test.ts(x)   Vitest
e2e/                    Playwright Test
render.yaml             the Render web service
.env                    the settings (git-ignored)
```

Libraries (all prefer what is already in `frontend/node_modules`): React, React Router, TanStack Query (server state and the optimistic move), TanStack Table (sorting and searching), `@dnd-kit` (drag and drop), Recharts, Radix Dialog and Checkbox, react-hook-form with zod, Tailwind CSS. Radix Dropdown Menu for the user menu. Sign-in talks to Supabase Auth with plain `fetch`, with no Supabase client library. Backend: FastAPI, SQLAlchemy Core, Pydantic, `psycopg` for Postgres and PyJWT to verify Supabase tokens.
