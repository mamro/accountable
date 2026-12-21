# Spec: Data model and rules

Part of the Accountable spec. The index is in `docs/spec.md`. The columns of each record are in the file for that record: `organizations.md`, `contacts.md`, `deals.md`, `activities.md`.

## Data model

SQLite file at `data/accountable.db` (already git-ignored). Overridable with the `ACCOUNTABLE_DB` environment variable, which the tests use. SQLAlchemy Core, no raw SQL. The tables are created when the database file is new, and the sample data is loaded at the same moment.

Foreign keys are declared, but SQLite ignores them unless a `PRAGMA` is run, and that would be raw SQL. So every delete cascade is written in application code, inside one transaction. This is also where the counts for the delete confirmation come from, so there is one source of truth for "what goes".

Dates with no time (close date, follow-up date) are stored as ISO `YYYY-MM-DD`. Moments (`occurred_at`, `created_at`) are stored as UTC ISO timestamps and shown in the browser's local time. "Today" always means the local date of the computer running the app. The browser and the server are the same machine, so they agree.

Money is stored as whole US dollars (integer). Cents are not needed for deal sizes.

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
