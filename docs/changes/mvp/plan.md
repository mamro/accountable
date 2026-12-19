# Plan: the Accountable MVP

Plan for the `mvp` change, built from `docs/changes/mvp/intent.md`, `docs/spec.md` and `docs/TECH_STACK.md`. Design B (Funnel first) is the visual target.

## Files that change

Root
- `package.json`: npm workspace (`frontend/`), scripts `dev`, `seed`, `test`; dev deps `concurrently`, `cross-env`, `@playwright/test`
- `pyproject.toml`, `uv.lock`: FastAPI, uvicorn, SQLAlchemy, Pydantic, pytest, httpx
- `docs/STATUS.md`: one-time setup, commands, progress. Updated after every phase
- `docs/changes/mvp/plan.md`: this plan

Backend (`backend/app/`)
- `main.py`: app, CORS-free `/api` mount, binds 127.0.0.1, seeds when the DB file is new
- `db.py`: SQLAlchemy Core tables, `ACCOUNTABLE_DB` override
- `rules.py`: stage defaults, late, expected revenue, stage-change rules, position renumbering, delete cascades and previews
- `schemas.py`: Pydantic models and validation
- `seed.py`: sample data with an optional "today"
- `routes/`: meta, organizations, contacts, deals, activities, dashboard
- `backend/tests/`: pytest files for rules, cascades, dashboard, validation, persistence, seed

Frontend (`frontend/`)
- Vite, React, TypeScript, Tailwind config, brand tokens as CSS variables, bundled fonts
- `src/api/`: typed client and TanStack Query hooks (including the optimistic move)
- `src/lib/`: money, dates, late check, pipeline totals, reorder logic
- `src/components/`: shell and nav, data table, dialog, forms (zod), delete confirmation, timeline, activity form, pills, chart wrappers
- `src/routes/`: Dashboard, Organizations, Contacts, Deals, their detail pages, Pipeline, not-found
- `*.test.ts(x)`: Vitest files beside the code

E2E
- `e2e/`: Playwright config (own ports, own DB, fixed today), a reset helper, and one spec file per intent criterion 1 to 7
- Screenshots of every screen kept for the manual pass

## Order of work

Phase 1, Skeleton. Check what already exists first. Workspace, FastAPI hello, Vite hello, `npm run dev`, `npm test` with one passing test of each kind, fonts, tokens, shell and nav.

Phase 2, Data layer. Tables, rules, seed, `npm run seed`, `GET /api/meta`. Backend only, driven by pytest first.

Phase 3, Organizations, contacts, deals. API and validation, then the shared table (search, sort), forms, delete confirmations with preview counts, detail pages, the contact status filter.

Phase 4, Activities and timelines. Activity API, log and edit forms, timelines on contact and deal pages, follow-up done checkbox, auto stage-change entries.

Phase 5, Pipeline. Move endpoint, board, dnd-kit mouse and keyboard, optimistic update with rollback, live totals, add deal in a column, late cards.

Phase 6, Dashboard. Dashboard endpoint, then the layout of mockup B: figures strip, funnel, two charts, stage chart, follow-ups, recent activity.

Phase 7, Polish and proof. Full Playwright suite, console-clean check, manual walk of every screen against the brand, fix list, final STATUS.md.

Each phase ends with its tests green and STATUS.md updated. Commit at the end of each phase.

## Risks

- Drag and drop persistence: positions, optimistic update and rollback are the likeliest bugs. Mitigate with pure reorder logic tested in Vitest before wiring the UI.
- Board and dashboard totals drifting apart. One definition of open and expected revenue, plus an e2e check that they agree.
- Cascade deletes by hand, with no database enforcement. The preview and the real delete must share one code path.
- Windows quirks: spawning two processes in `npm run dev`, Playwright starting the servers, `uv` on PATH. Test on this machine early, in phase 1.
- Brand fidelity: spec concerns 2, 5, 6 and 12 give rules that are easy to miss (USD suffix, no edge stripes, grey stages). Review each screen against them.
- Charts: low contrast of the Pale series and accessibility text equivalents are easy to skip.
- Date handling: "today" differs between seed, tests and the browser. Inject it everywhere and avoid UTC midnight surprises.
- Library choice: prefer what is already in `frontend/node_modules` so the app still installs and runs offline.
- Scope creep: the spec's non-goals (stage history, paging, dark mode) stay out.

## Proof

Unit tests, pytest
- Stage defaults, hand-set probability kept, hand-set wins alongside a stage change
- Won and Lost set the close date to today; a within-column move adds no entry and changes no probability
- Position renumbering after moves
- Late boundary: closing today is not late
- Delete cascades and previews for all four record types; preview counts equal what is deleted
- Contact move to another organization refused with 409 when they are a main contact
- Dashboard figures against seeded data with a fixed today, including zero-filled months, the cumulative funnel and follow-up order
- Validation errors per resource
- Persistence across app recreation on the same file
- Seed counts, spread, at least 4 late deals and 4 overdue follow-ups

Unit tests, Vitest
- Money and date formatting (`$48,000 USD`, compact `$48K USD`)
- Late check, open-pipeline and expected-revenue totals
- Table sort and search
- Form validation messages
- Pipeline reorder logic and column totals

End-to-end, Playwright with Chrome (one group per intent criterion)
1. Start, land on dashboard, every screen has sample data
2. Add, search, sort, edit, delete with confirmation counts for organizations, contacts and deals; kept after reload and restart; reset brings the sample data back
3. Contact status filter and links between records
4. Drag between and within columns, stage and probability change in the deals table, order survives reload, totals change at once, add in a column, Late pill shows
5. Log activity and follow-up on a contact and a deal, newest first, stage-change entry, follow-ups on the dashboard until done
6. Mark a deal won, dashboard figures and charts change; new follow-up appears; board open total equals dashboard open pipeline
7. No console errors or warnings on any screen; screenshots saved

Manual, before calling it done (intent criterion 8)
- Walk every section and action in a real browser, check each screen by eye against the brand, confirm the console is clean
