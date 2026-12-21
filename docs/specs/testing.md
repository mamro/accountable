# Spec: Testing

Part of the Accountable spec. The index is in `docs/spec.md`. What each test layer covers.

## Testing

Every test run uses its own database file and its own ports, so running them never touches `data/accountable.db`.

**pytest (backend):**
- Rules: stage defaults, hand-set probability kept until the stage changes, hand-set probability supplied with a stage change wins, Won and Lost set the close date to today, a within-column move changes no probability and adds no entry, position renumbering.
- Late logic around the boundary (closing today isn't late).
- Delete cascades and previews for each record type, including the contact rules, and that the counts in the preview equal what actually goes.
- Moving a contact to another organization when they are a main contact is refused.
- Dashboard figures against the seeded data with a fixed "today": totals, expected revenue, monthly won with zero-filled months, the funnel cumulative rule, follow-up selection and order.
- Validation errors for each resource.
- Persistence: data written through the API is there after the app is recreated on the same file.
- Seed: counts, spread of stages and statuses, at least 4 late deals, 4 overdue follow-ups.

**Vitest (frontend):**
- Money and date formatting (`$` prefix and `USD` suffix, compact form), the late check, the open-pipeline and expected-revenue totals from a list of deals.
- Table sorting and search behaviour.
- Form validation messages.
- Pipeline reorder logic: given a list and a drop, the new order and column totals.

**Playwright (e2e, installed Google Chrome):** starts backend and frontend itself with a fresh seeded test database and a fixed "today" for the seed; each test resets the data. The tests are grouped by what a salesperson does:

1. Start, land on the dashboard, every screen has data.
2. For organizations, contacts and deals: add, search, sort, edit, delete (with the confirmation text and counts), reload and see the change kept, restart the app and see it kept; run the reset and see the sample data return.
3. Contact status filter; links between records.
4. Drag a card to another column: the stage and probability change on the deals table; drop a card above and below others in its own column and in another and reload to see it stay; board and column totals change at once; add a deal in a column; late deals have the Late pill.
5. Log an activity and a follow-up on a contact and on a deal; they appear newest first; a stage change adds its entry; follow-ups appear on the dashboard as upcoming or overdue until marked done.
6. Mark a deal won: the dashboard's won figures and charts change; add a follow-up: it appears. The board's open total equals the dashboard's open pipeline.
7. Dark mode: the toggle switches the app to dark mode and back; the choice is kept after a reload, with the right mode showing from the first paint; a first visit starts in light mode.
8. Every screen, in both modes: no errors or warnings in the browser console, and a screenshot is kept for a human to look at.

Passing tests is not enough. Before a change is called finished, someone also uses the product end to end in a real browser, the way a salesperson would, checks each screen by eye against the brand, and checks that the browser console shows no errors. The e2e screenshots are the starting point.
