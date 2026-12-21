# Plan: sign-in, search and a user menu

How `intent.md` gets built. The product behaviour is already written in `docs/spec.md` and the area files in `docs/specs/` (`auth.md`, `api.md`, `search.md`, `shell.md`, `data-model.md`, `deployment.md`, `running.md`, `testing.md`), so this plan doesn't repeat it. It says which files change, in what order, what could go wrong and how each part is proved. No code is written yet.

Three decisions the rest of the plan relies on:

- **No `.env` loading in the app.** The `dev`, `serve` and `seed` npm scripts pass the file in with `uv run --env-file .env`, and Vite reads it through `envDir`. The test commands never do, so tests, `npm run check` and CI see the same thing with or without `.env`. The tests also blank `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` for the processes they start, in case the shell has them.
- **Routers are found, not listed.** `backend/app/routes/__init__.py` imports every module in the package that has a `router` and builds one `api_router` with the sign-in dependency on it. A new route module (search) is picked up without anyone editing an existing file, and no route can be added outside sign-in by forgetting a line.
- **The sample data is never loaded by the app.** `create_app` runs the migrations and nothing else. Tests and the end-to-end server load the sample data themselves.

## Files that change

Eight parts. Each file is listed under exactly one part, so the parts can be built by different agents at the same time without editing the same file. Where a part needs something from another, the interface is named and is the only coupling. Nothing outside these lists is edited. `frontend/src/styles.css` is not edited: the new screens use the existing tokens.

### Part 1: database, settings and deployment (backend, phase 1 and the finish)

Owns every dependency and script file, so no other part touches a lock file.

- `backend/app/settings.py` (new): reads `ACCOUNTABLE_DB` (a SQLite file, used by tests), `DATABASE_URL`, `SUPABASE_URL` and `ACCOUNTABLE_TEST_AUTH`. `ACCOUNTABLE_DB` wins over `DATABASE_URL`. With neither, start-up fails with a message naming `DATABASE_URL` (the old default file `data/accountable.db` goes away). Turns Supabase's `postgresql://` into `postgresql+psycopg://`. Refuses to start when `ACCOUNTABLE_TEST_AUTH` is on and `SUPABASE_URL` or `DATABASE_URL` is set.
- `backend/app/db.py`: the four author columns on organizations, contacts, deals and activities (nullable strings; ids are strings because Supabase ids are UUIDs); `make_engine` for Postgres through psycopg with prepared statements off; a SQLite connection hook that replaces `lower()` with Python's so case-folding matches Postgres for more than ASCII; `is_new` and `resolve_db_path` are replaced by the settings.
- `backend/migrations/__init__.py` (new): the runner. A `schema_migrations` table lists what has run; each migration runs in a transaction; a second run changes nothing. No Alembic (see Risks).
- `backend/migrations/0001_initial.py`, `backend/migrations/0002_authorship.py` (new): the tables as they are today, then the author columns. Both check what exists first, so they also work on an old local SQLite file.
- `backend/app/seed.py`: the sample data keeps empty author fields. `reset_database` deletes rows in dependency order after migrating, instead of dropping tables, so it works on Postgres and keeps `schema_migrations`. On Postgres it prints the database it would wipe and stops unless run with `--yes`.
- `backend/app/main.py`: `create_app` runs the migrations, includes `routes.api_router` under `/api`, no longer loads the sample data, keeps the `ACCOUNTABLE_E2E` reset route (now behind sign-in like every other route), and, when `frontend/dist` exists, serves it with `index.html` for every unknown address outside `/api` (finish step).
- `backend/tests/test_migrations.py`, `backend/tests/test_settings.py` (new): migrations on an empty database and a second run; the old-file case; settings precedence; the refusal to start with the test stand-in and real settings together.
- `backend/tests/test_persistence_seed.py`: the seed check "no author on any sample record"; persistence still on one SQLite file.
- `pyproject.toml`, `uv.lock`: add `psycopg[binary]` and `pyjwt[crypto]`.
- `package.json`, `package-lock.json`, `frontend/package.json`: `dev`, `serve` and `seed` use `--env-file .env`; `serve` builds the frontend and runs uvicorn on one port; `seed` passes `--yes` through; add `@radix-ui/react-dropdown-menu` here, in phase 1, so Part 7 later touches no lock file.
- `render.yaml` (new), `.env.example` (new, names only, no values) (finish step).

### Part 2: backend sign-in and authorship (phase 1)

- `backend/app/auth.py` (new): `current_user` dependency. Reads the bearer token, verifies signature and expiry against the project's signing keys (`SUPABASE_URL/auth/v1/.well-known/jwks.json`, cached) and returns `User(id, email)`. When `ACCOUNTABLE_TEST_AUTH` is on it verifies the stand-in's fixed test key instead and never makes a network call. Every failure is `401` with "Sign in to continue."
- `backend/app/routes/__init__.py`: builds `api_router` as described above.
- `backend/app/routes/deps.py`: re-exports `current_user` next to `get_conn`.
- `backend/app/routes/organizations.py`, `contacts.py`, `deals.py`, `activities.py`: take the user from `current_user`; creating sets both pairs, editing sets the updated pair; the deal move sets it on the moved deal only.
- `backend/app/rules.py`: `log_stage_change` and `apply_stage_change` take the user, so a stage change is authored by whoever moved the deal.
- `backend/app/queries.py`: the detail and list queries return the author columns.
- `backend/app/schemas.py`: the author fields in responses, and the four names dropped from request bodies without an error (see Risks).
- `backend/tests/tokens.py` (new): the one place that mints test tokens (valid, expired, forged, malformed). Used by pytest and by the stand-in.
- `backend/tests/conftest.py`: the `client` fixture signs in as a test user and loads the sample data itself; `empty` stops patching `main.load_seed`; an autouse fixture blanks the three Supabase settings.
- `backend/tests/test_auth.py`, `backend/tests/test_authorship.py` (new); `test_dashboard.py`, `test_deletes.py`, `test_rules.py`, `test_validation.py`: edited only where they build their own client or call the rules.

### Part 3: test stand-in for Supabase Auth and the end-to-end harness (phase 1)

- `e2e/fake_auth.py` (new): a small server on its own port that answers what the browser's sign-in code calls (`/auth/v1/token` for the password and refresh grants, `/auth/v1/logout`) for a few made-up users, with tokens from `backend/tests/tokens.py`. It has one test-only call that makes refresh fail, to prove the return to the sign-in screen.
- `e2e/serve.py`: starts the API with `ACCOUNTABLE_TEST_AUTH` on and loads the sample data itself.
- `playwright.config.ts`: a third web server (the stand-in); the Vite server gets `SUPABASE_URL` pointing at it and a made-up publishable key; the three real settings are blanked for every server.
- `e2e/fixtures.ts`, `e2e/helpers.ts`: the `page` fixture gets a token from the stand-in and stores the session before the app loads, so the existing specs need no sign-in steps; the reset call carries the token; a `signedOut` option and a second test user for the authorship test.
- `e2e/7-console.spec.ts`: adds the sign-in screen, and keeps both modes.
- `e2e/9-sign-in.spec.ts` (new): the sign-in tests below.
- `.claude/agents/ui-check.md`: how it signs in through the stand-in (only if the file names a sign-in step today).

### Part 4: frontend sign-in (phase 1)

- `frontend/src/lib/auth.ts` (new): the session store (saved in the browser's storage, with the same try/catch habit as `theme.ts`), sign in, refresh (one request at a time), sign out, and the pure `authView(state)` that says loading, signed out or signed in. Plain `fetch` to Supabase, no client library.
- `frontend/src/lib/auth.test.ts` (new).
- `frontend/src/components/SignIn.tsx` (new): the sign-in screen.
- `frontend/src/components/AuthGate.tsx` (new): shows the loading state, the sign-in screen or the app; on sign-out it clears the TanStack Query cache.
- `frontend/src/api/client.ts`: adds the bearer token; on a `401` it refreshes once and retries, then signs out.
- `frontend/src/api/types.ts`: the four author fields on the four record types.
- `frontend/src/main.tsx`: wraps the routes in `AuthGate`.
- `frontend/vite.config.ts`: `envDir` at the repo root and `envPrefix: ["SUPABASE_"]`, so `DATABASE_URL` can never reach the bundle.
- It exposes `useAuth()` returning `{ email, signOut }` for Part 7.

### Part 5: frontend author lines (phase 1)

- `frontend/src/lib/author.ts` (new), `frontend/src/lib/author.test.ts` (new): "Added by", "Last changed by" (only when the updated id differs from the created id), "Sample data" when the created pair is empty.
- `frontend/src/components/Timeline.tsx`: the lines in small muted text on each entry.
- `frontend/src/routes/Details.tsx`: the lines under the header of each detail page.
- `e2e/11-authorship.spec.ts` (new).

### Part 6: search (phase 2)

- `backend/app/routes/search.py` (new): `GET /api/search`; its response models live in this file, so `schemas.py` stays with Part 2. Matching is `lower(column) LIKE '%…%'` built with SQLAlchemy's `contains(..., autoescape=True)` on a lowered term, so `%` and `_` are plain characters. At most 5 per group, ordered by name; a contact matches on first, last or the two joined.
- `backend/tests/test_search.py` (new).
- `frontend/src/api/search.ts` (new): the query hook (its own file, so `hooks.ts` stays with no one).
- `frontend/src/lib/search.ts` (new), `frontend/src/lib/search.test.ts` (new): flattening the groups into rows, moving the highlight with the arrow keys across groups, the "Nothing matches" text.
- `frontend/src/components/SearchBox.tsx` (new): the combobox with its own small magnifier icon (so `Icon.tsx` stays with Part 7), a 200 ms pause before it asks, results under the box.
- `e2e/10-search.spec.ts` (new).

### Part 7: user menu and theme (phase 3)

- `frontend/src/components/UserMenu.tsx` (new): the initials button ("Account menu"), the email label, Light, Dark and System with the current one marked, Sign out. Built on `@radix-ui/react-dropdown-menu` for the keyboard and focus behaviour.
- `frontend/src/components/TopBar.tsx` (new): the search box on the left, the menu on the right, on the page background with no border.
- `frontend/src/components/Shell.tsx`: mounts `TopBar`; the sidebar loses the theme toggle.
- `frontend/src/components/ThemeToggle.tsx`: deleted.
- `frontend/src/components/Icon.tsx`: a monitor icon and a check; the sun and moon already exist.
- `frontend/src/lib/theme.ts`: Light, Dark and System; `resolveMode(choice, prefersDark)`; a listener so System follows the device while the app is open; the stored value stays under the same key, and an old `light` or `dark` keeps working.
- `frontend/src/lib/theme.test.ts`: the existing contrast tests stay; the choice and System tests are added.
- `frontend/src/lib/initials.ts` (new), `frontend/src/lib/initials.test.ts` (new).
- `frontend/index.html`: the inline script before first paint also resolves System.
- `e2e/8-dark-mode.spec.ts`: rewritten to use the menu, plus System.

### Part 8: wrap-up (last)

- `docs/STATUS.md` (what is done, how to run it with the new settings), and any area file in `docs/specs/` or `docs/spec.md` whose text no longer matches what was built. Written once, at the end, by one agent.

## Order of work

The parts above are build units; the phases are the order. Within a phase, parts are listed in the order they depend on each other, and parts with no dependence on each other can run at the same time.

**Phase 1: sign-in and the database**

1. Part 1 first, with its tests: settings, `db.py`, migrations, the seed, `create_app` without auto-seeding, and the two new dependencies. Gate: `npm run check:quick` is green with the old routes still unprotected.
2. Part 2 next: `auth.py`, `api_router`, authorship in the routes and rules, the token helper, `conftest.py`. Tests first for the walk-every-route 401 check and the author rules. Gate: pytest green, each test under a second.
3. Part 3, Part 4 and Part 5 in parallel once the token helper exists. Part 4 and Part 5 agree only on the four author fields in `types.ts`.
4. Run `npm run check`. Checkpoint commit.
5. By hand, once, outside the tests: add a user in Supabase's dashboard, put the three settings in `.env`, run `npm run seed -- --yes`, `npm run dev`, sign in. I can't read `.env` (it's denied for me), so this step is yours; tell me what you see.

There's no Sign out button until phase 3 (the spec puts it in the user menu). Until then sign-out is covered by `auth.test.ts`; the e2e sign-out test is written in phase 1 and turns green when the menu lands in phase 3. I'd rather accept that than add a temporary button to `Shell.tsx`, which Part 7 owns.

**Phase 2: search**

6. Part 6 backend first: `test_search.py` then `routes/search.py`. The auto-discovery means it needs no other edit and is behind sign-in the moment it exists (the walk-every-route test already covers it).
7. Part 6 frontend: `lib/search.ts` with tests, then the hook, then `SearchBox.tsx`. The box is mounted by `TopBar` in phase 3 (same reason as above), so `10-search.spec.ts` is written now and goes green with phase 3. Until then the backend is proved by pytest and the logic by Vitest.

**Phase 3: the user menu**

8. Part 7: `initials.ts` and the new `theme.ts` with tests first, then the head script in `index.html`, then `UserMenu`, `TopBar`, `Shell`, and deletion of `ThemeToggle`. Then the e2e files. Gate: every e2e file from phases 1 to 3 is green.

**Finish**

9. Part 1's finish step: static serving and the SPA fallback in `main.py`, `npm run serve`, `render.yaml`, `.env.example`. Run `npm run serve` and sign in against Supabase (criterion 6, by hand, yours).
10. Run `ui-check` on every screen in both modes, then the `reviewer` agent against `docs/REVIEW.md`, then fix, then `docs/IMPROVE.md`.
11. Part 8: STATUS and spec drift. Final `npm run check`, run once with the Supabase settings in the shell and once with them blank, to prove criterion 1.

## Risks

- **Render can't reach Supabase's direct database address.** The direct connection is IPv6 only and Render's free plan is IPv4. `DATABASE_URL` has to be the pooler string. The pooler's transaction mode breaks psycopg's automatic prepared statements, which is why `make_engine` turns them off. Neither can be tested in CI. Proof is the by-hand run in step 9, and `running.md` should tell the reader which string to copy.
- **Token verification depends on the project's signing keys.** Reading the keys from the JWKS address needs a project that uses Supabase's asymmetric signing keys. A project still on the old shared secret has no keys there, and the three agreed settings don't include the secret. Check the project's JWT settings before step 2; if it is on the old scheme, either switch the project's keys (my suggestion) or add a fourth setting, which changes the intent.
- **Three new dependencies need a case.** `psycopg[binary]`: no Postgres driver exists today and the spec names it. `pyjwt[crypto]`: hand-written signature checks are exactly where a bug becomes a security hole, and `crypto` brings `cryptography`, which ES256 needs. `@radix-ui/react-dropdown-menu`: the project already uses Radix for the dialog and checkbox, and a hand-built menu has to get arrow keys, focus return and typeahead right. Alembic is left out on purpose: two migrations on Core are about 60 lines, and it would add a dependency and a second way to describe the tables. If the schema grows, revisit.
- **Request bodies with author fields.** The schemas may forbid unknown fields today (there is an `extra_forbidden` message), so a body containing `created_by_email` would answer 422 instead of being ignored as the spec says. Part 2 strips the four names before validation and has a test for it.
- **Removing the auto-seed changes every test that relied on it.** The `client` fixture, `empty`, the e2e server and the e2e reset all load the sample data now. If a test file builds its own `TestClient`, it will find an empty database and fail loudly, which is the intent. `reset_database` now deletes rows instead of dropping tables, so ids on Postgres don't restart from 1; nothing in the app depends on that, and SQLite does restart.
- **Case-insensitive search can differ between databases.** SQLite's `lower()` only folds ASCII; Postgres' folds more. The connection hook in Part 1 fixes SQLite. The tests cover ASCII and one accented name.
- **The test stand-in must never reach production.** It's guarded three ways: it is off unless `ACCOUNTABLE_TEST_AUTH` is set, the app refuses to start if that is set next to real settings, and `render.yaml` never defines it. The refusal has its own pytest. The stand-in code lives in `e2e/` and `backend/tests/`, not in the deployed app.
- **A secret in the bundle.** Vite exposes only names starting with `SUPABASE_`, so `DATABASE_URL` can't leak, and the publishable key is meant to be public. A Vitest test reads `vite.config.ts` and fails if the prefix list ever contains anything else. Gitleaks stays on.
- **Vitest runs in plain Node here** (no jsdom, no testing library), and I'm not adding either. Logic is written as pure functions (`authView`, `authorLines`, `initials`, `resolveMode`, search row movement) and the components are proved in the browser tests.
- **Time limits.** Every unit test must run under a second. Migrations and seeding per test are the likely cost, so the `client` fixture seeds once per test as it does today and JWT checks use the fast test key. I'll run `pytest --durations=15` and Vitest's reporter at each gate and fix anything near the limit. Playwright is not part of that limit.
- **The sign-out and search browser tests wait for phase 3.** Both depend on `Shell.tsx`, which belongs to Part 7. The alternative is to give `Shell.tsx` and `TopBar.tsx` to Part 6 and let Part 7 build only `UserMenu.tsx`, but then phase 2 would import a file that doesn't exist yet. I chose the clean ownership and the late green tests; say if you'd rather have it the other way.
- **The old local data is left behind.** The old `data/accountable.db` is no longer opened by default. That's in the intent's "not in this change", but the first `npm run dev` after this change fails until `.env` is filled in, so STATUS says so.

## Proof

Maps to the success criteria in `intent.md`. All of it runs without Supabase and without `.env`.

**pytest (`backend/tests/`)**

- `test_auth.py` (criterion 2): walks `app.routes` and, for every path under `/api`, checks 401 with "Sign in to continue." for no token, a malformed one, a forged one and an expired one, so a new route can't be missed; a valid test token gets through; the user comes from the token, never the body; author fields in a body are ignored.
- `test_authorship.py` (criterion 3): create sets both pairs; edit sets only the updated pair; marking a follow-up done is an edit; a stage change entry is authored by the user who moved the deal; a deal move that only renumbers others leaves them untouched; sample records have all four fields empty; list and detail responses carry the fields.
- `test_search.py` (criterion 4): ignores case; first name, last name and full name; one accented name; grouping; at most 5 each; `%` and `_` are plain characters; blank gives three empty lists; refuses without sign-in.
- `test_migrations.py` (criterion 1): empty database, second run changes nothing, an old-shaped SQLite file is brought up to date.
- `test_settings.py` (criterion 1): `ACCOUNTABLE_DB` wins; no settings gives the clear error; the app refuses to start with the stand-in on and `SUPABASE_URL` or `DATABASE_URL` present.
- The existing suites (`test_dashboard`, `test_deletes`, `test_rules`, `test_validation`, `test_persistence_seed`) keep passing, now signed in; the seed test also checks that no sample record has an author. Coverage stays at 80% or more.

**Vitest (`frontend/src/**/*.test.ts`)**

- `auth.test.ts`: `authView` for loading, signed out and signed in (the signed-out app shows the sign-in screen, with no flash while loading); the saved session round-trip; one refresh at a time; the wrong-password message and a network failure message; sign out clears the session.
- `author.test.ts` (criterion 3): "Added by x", "Last changed by y" only when different, "Added by Sample data", and the edited-sample case.
- `search.test.ts` (criterion 4): grouping order, empty groups hidden, arrow keys across groups with the wrap at both ends, "Nothing matches" text.
- `initials.test.ts`: `ana.lopez@example.com` is AL, `ana@example.com` is AN, dashes and underscores split, a short or odd name doesn't throw.
- `theme.test.ts` (criterion 5): the choice is saved and read back, an old `light` or `dark` value still works, System follows `prefersDark` and changes with it, a blocked storage falls back to light; the existing contrast tests still pass.
- A config test: the Vite prefix list is exactly `SUPABASE_`.
- All existing Vitest tests, and coverage thresholds unchanged.

**Playwright (`e2e/`, installed Chrome, signed in through the stand-in)**

- `9-sign-in.spec.ts` (criterion 2): signed out, a deep link to each of the eight routes shows the sign-in screen and, after signing in, opens that page; a wrong password shows "The email or password is wrong."; a reload stays signed in; Sign out (via the menu, so green from phase 3) returns to the sign-in screen, a reload stays signed out, and the next sign-in sees none of the previous person's data; a failed refresh returns to the sign-in screen.
- `10-search.spec.ts` (criterion 4): lowercase part of a name lists the organization, contact and deal under their three headings; picking each opens its page and clears the box; arrow keys and Enter work; Escape closes; a text with no match says "Nothing matches"; the table search boxes still filter the rows already loaded.
- `11-authorship.spec.ts` (criterion 3): a record added in the test shows "Added by" the test user's email on its page and on its timeline entries; a sample record shows "Added by Sample data"; an edit by the second test user adds "Last changed by".
- `8-dark-mode.spec.ts` (criterion 5), rewritten: the menu's Light and Dark switch the app; the choice survives a reload with the right mode on first paint; a first visit is light; System follows the emulated colour scheme, including when it changes while the app is open; the sidebar no longer has the toggle; the menu opens and closes with the keyboard and returns focus to its button.
- `7-console.spec.ts`: every screen, including the sign-in screen, in both modes, with no console errors or warnings; screenshots kept in `e2e/screenshots/`.
- `1` to `6`: unchanged specs, which now run signed in and prove "signed in, everything works as before".

**Checks that aren't automated**

- Criterion 1: `npm run check` once with the three Supabase settings exported in the shell and once with them blank; same result both times.
- Criterion 6: `npm run serve` on this computer against Supabase, signed in as a real user added in the dashboard, with the data loaded by `npm run seed -- --yes`; every screen opens, a record added shows its author, search finds it, the menu theme sticks. Yours to run, because `.env` is off limits to me.
- `ui-check` over every screen in light and dark, the `reviewer` agent against `docs/REVIEW.md`, and `docs/IMPROVE.md` before the merge, as `AGENTS.md` requires.
