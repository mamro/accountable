# Spec: Data model and rules

Part of the Accountable spec. The index is in `docs/spec.md`. The columns of each record are in the file for that record: `organizations.md`, `contacts.md`, `deals.md`, `activities.md`.

## Data model

Postgres on Supabase, reached through the `DATABASE_URL` setting. SQLAlchemy Core, no raw SQL (the one exception is migration 0002's `ALTER TABLE`), so the same tables and queries also run on SQLite. The tests set `ACCOUNTABLE_DB` instead, a SQLite file of their own, and never reach Supabase. The tables are created and updated by migrations that run every time the app starts and change nothing when there is nothing new. The app never loads the sample data by itself (see `sample-data.md`). The data in the old local SQLite file is not moved across.

Foreign keys are declared. SQLite ignores them unless a `PRAGMA` is run, which would be raw SQL, and Postgres enforces them. So every delete cascade is written in application code, inside one transaction, and behaves the same on both. This is also where the counts for the delete confirmation come from, so there is one source of truth for "what goes".

Dates with no time (close date, follow-up date) are stored as ISO `YYYY-MM-DD`. Moments (`occurred_at`, `created_at`) are stored as UTC ISO timestamps and shown in the browser's local time. "Today" is the server's date, and the server runs in UTC. The server sends it to the browser (as `today` in `GET /api/meta`), and everything that needs it, including the late check on the pipeline board, uses that date, so every screen and every person agrees. Moments are still shown in the browser's local time.

Money is stored as whole US dollars (integer). Cents are not needed for deal sizes.

**Authorship.** Organizations, contacts, deals and activities each store who added them and who last changed them (`created_by_id`, `created_by_email`, `updated_by_id`, `updated_by_email`), set by the backend from the signed-in user. The rules are in `auth.md`.

## Rules

**Stage defaults.** New 10, Qualified 25, Proposal 50, Negotiation 75, Won 100, Lost 0. One table, defined once in the backend and sent to the frontend by `GET /api/meta`, so the two can't drift.

**Open deal.** Any deal whose stage isn't Won or Lost.

**Late deal.** Open and `close_date` before today. A deal closing today isn't late.

**Expected revenue** of a deal is `value × probability / 100`. Totals sum the unrounded values and are rounded once for display.

**When a deal's stage changes (any route: pipeline drag, edit form, API):**
1. Probability becomes the new stage's default, unless the same request also changed the probability by hand, in which case the hand-set number wins. A probability set by hand and not accompanied by a stage change is kept as is.
2. If the new stage is Won or Lost, `close_date` becomes today, unless the same request also changed the close date by hand.
3. A `stage_change` activity "Moved from {Old} to {New}" is added, with `occurred_at` now.
4. The deal goes to the position the request asks for in the new stage, or the bottom if it didn't say.

**When a deal moves within its own stage:** only `position` changes. No probability change, no timeline entry.

**Positions.** After any move, the affected columns are renumbered 0, 1, 2… in one transaction. New deals go to the bottom of their stage unless a position is given.

**Deletes (all in one transaction, each with a count preview):**

| Delete | Also removes | Keeps |
|---|---|---|
| Organization | its contacts, its deals, every activity on those contacts and deals | |
| Contact | activities that belong only to the contact | activities that also belong to a deal (contact cleared); deals where they were the main contact (main contact cleared) |
| Deal | its activities, including stage changes | contacts and the organization |
| Activity | nothing else | |

**Moving a contact to another organization** is refused (HTTP 409, with a message) if they are the main contact on a deal of the old organization. The message says how many deals and asks the user to change those first. A deal can't be given a main contact from a different organization either.

**Validation** lives on the backend (Pydantic models) and is repeated on the frontend forms with zod so errors show beside the field. Required fields, email and URL shapes, `value >= 0`, `probability` 0 to 100, valid dates. Error messages are plain sentences ("Enter a value of 0 or more.").
