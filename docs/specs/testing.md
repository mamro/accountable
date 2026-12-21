# Spec: Testing

Part of the Accountable spec. The index is in `docs/spec.md`. What each test layer covers.

## Testing

Every test run uses its own SQLite database file and its own ports, so running them never touches Supabase or any real data. No test needs an internet connection, a secret or a `.env`, and the result is the same with or without the settings in `.env`; CI has none. Every unit test, old and new, runs in under a second.

**pytest (backend):**
- Rules: stage defaults, hand-set probability kept until the stage changes, hand-set probability supplied with a stage change wins, Won and Lost set the close date to today, a within-column move changes no probability and adds no entry, position renumbering.
- Late logic around the boundary (closing today isn't late).
- Delete cascades and previews for each record type, including the contact rules, and that the counts in the preview equal what actually goes.
- Moving a contact to another organization when they are a main contact is refused.
- Dashboard figures against the seeded data with a fixed "today": totals, expected revenue, monthly won with zero-filled months, the funnel cumulative rule, follow-up selection and order.
- Validation errors for each resource.
- Persistence: data written through the API is there after the app is recreated on the same file.
- Seed: counts, spread of stages and statuses, at least 4 late deals, 4 overdue follow-ups, and no author on any sample record.
- Sign-in: every route under `/api` (found by walking the app's routes, so a new route can't be forgotten) answers 401 with no token, a malformed one, a forged one and an expired one; a valid test token gets through; the user comes from the token, and author fields in a request body are ignored.
- Authorship: create sets both pairs, edit sets only the updated pair, marking a follow-up done counts as an edit, a stage change is added by the user who moved the deal, records the move only renumbered are untouched.
- Search: ignores case; matches contacts by first name, last name and full name; groups; at most 5 each; `%` and `_` are plain characters; blank gives empty lists; needs sign-in.
- Migrations: run on an empty database, and a second run changes nothing.

**Vitest (frontend):**
- Money and date formatting (`$` prefix and `USD` suffix, compact form), the late check, the open-pipeline and expected-revenue totals from a list of deals.
- Table sorting and search behaviour.
- Form validation messages.
- Pipeline reorder logic: given a list and a drop, the new order and column totals.
- Initials from an email; the theme choice, including System following the device setting; the author line text ("Added by", "Last changed by", "Sample data"); the search dropdown's grouping and keyboard movement; a signed-out app shows the sign-in screen.

**Playwright (e2e, installed Google Chrome):** starts backend and frontend itself with a fresh seeded test database and a fixed "today" for the seed; each test resets the data. The tests are signed in as a made-up user by a test stand-in for Supabase Auth, which needs no real password and contacts nothing. The stand-in cannot be switched on in the deployed app: a pytest checks that the app refuses to start when it is on and the real Supabase settings are present. The `ui-check` agent signs in the same way. With `ACCOUNTABLE_E2E=1` the API also has `POST /api/_e2e/reset` (behind sign-in like every route), which wipes the database and reloads the sample data; the app refuses to start when it is set next to `SUPABASE_URL` or `DATABASE_URL`, and a pytest checks that. It is not defined in `render.yaml`. The tests are grouped by what a salesperson does:

1. Start, land on the dashboard, every screen has data.
2. For organizations, contacts and deals: add, search, sort, edit, delete (with the confirmation text and counts), reload and see the change kept, restart the app and see it kept; run the reset and see the sample data return.
3. Contact status filter; links between records.
4. Drag a card to another column: the stage and probability change on the deals table; drop a card above and below others in its own column and in another and reload to see it stay; board and column totals change at once; add a deal in a column; late deals have the Late pill.
5. Log an activity and a follow-up on a contact and on a deal; they appear newest first; a stage change adds its entry; follow-ups appear on the dashboard as upcoming or overdue until marked done.
6. Mark a deal won: the dashboard's won figures and charts change; add a follow-up: it appears. The board's open total equals the dashboard's open pipeline.
7. Theme: the user menu's Dark and Light choices switch the app; the choice is kept after a reload, with the right mode showing from the first paint; a first visit starts in light mode; System follows the browser's emulated colour scheme, including when it changes while the app is open.
8. Sign-in: signed out, a deep link to any page shows the sign-in screen and, once signed in, opens that page; a wrong password shows the message; Sign out returns to the sign-in screen and a reload stays signed out.
9. Search: typing part of a name in lower case in the top bar lists the matching organization, contact and deal under their headings; picking each opens its page; a text with no match says so.
10. Authorship: a record added in the test shows "Added by" the test user's email, a sample record shows "Added by Sample data", and an edit by another test user shows "Last changed by".
11. Every screen, including the sign-in screen, in both modes: no errors or warnings in the browser console, and a screenshot is kept for a human to look at.

Passing tests is not enough. Before a change is called finished, someone also uses the product end to end in a real browser, the way a salesperson would, checks each screen by eye against the brand, and checks that the browser console shows no errors. The e2e screenshots are the starting point.
