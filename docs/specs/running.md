# Spec: Running it

Part of the Accountable spec. The index is in `docs/spec.md`. Commands and project layout.

## Commands

All at the repo root, as npm scripts, working the same on Mac, Linux and Windows. Setup, once: `npm install` and `uv sync`.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the backend (`uvicorn` on `127.0.0.1:8000`, run through `uv run`) and the frontend (Vite on `localhost:5173`, proxying `/api` to the backend) together, with the output of both in one terminal. The backend creates and seeds the database if the file is missing. Open `http://localhost:5173`. |
| `npm run seed` | Deletes all data and loads the sample data again. Run it while the app is stopped. It asks for no confirmation, so it is documented as destructive. |
| `npm test` | Runs Vitest, pytest and Playwright in turn and fails if any fails. |

The project uses `concurrently` to run two processes in `npm run dev`, and `cross-env` for environment variables, so there is no shell-specific syntax. `docs/STATUS.md` records the one-time setup and these commands.

## Project layout

```
package.json            npm scripts; frontend/ is a workspace
pyproject.toml, uv.lock Python project, at the repo root
backend/app/            main.py (FastAPI), db.py (SQLAlchemy Core tables), rules.py (stage rules, totals),
                        seed.py, routes/ (one module per resource), schemas.py (Pydantic)
backend/tests/          pytest
frontend/src/           routes/, components/, api/ (typed client + TanStack Query hooks), lib/ (money, dates, late)
frontend/src/**/*.test.ts(x)   Vitest
e2e/                    Playwright Test
data/                   accountable.db (git-ignored)
```

Libraries (all prefer what is already in `frontend/node_modules`): React, React Router, TanStack Query (server state and the optimistic move), TanStack Table (sorting and searching), `@dnd-kit` (drag and drop), Recharts, Radix Dialog and Checkbox, react-hook-form with zod, Tailwind CSS. Backend: FastAPI, SQLAlchemy Core, Pydantic.
