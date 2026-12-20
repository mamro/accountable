# Spec: Accountable

This is the single description of Accountable as it stands today: what it does, how it behaves and how it looks. It is the first thing to read. It is built on `docs/TECH_STACK.md` and styled with the project brand skill (`.claude/skills/brand/SKILL.md`). When the product changes, this file changes with it.

## Problem

A small business keeps track of its customers and sales in spreadsheets, inboxes and people's heads. Nobody can see at a glance which companies we deal with, who our contacts are, what's in the sales pipeline, what happened last with a customer or what needs doing next.

## What Accountable is

A business management system: a sales CRM that will grow into a full Business OS, including ERP. Today it is a complete sales CRM for one person, running on their own computer: a private Salesforce that does the everyday CRM essentials well. It should feel sharp, modern and professional.

It has five sections (Dashboard, Organizations, Contacts, Deals, Pipeline) and four kinds of record (organization, contact, deal, activity), described below. It ships with realistic sample data and runs locally with no internet connection. Every change is kept in a local database, and one command resets the data to the sample data.

Not in the product: sign-in, user accounts or several users; a phone layout; following the device's own dark mode setting; AI features; email, calendar or phone integrations; currencies other than US dollars; reports beyond the dashboard; tags or custom fields; changing the pipeline stages; importing or exporting data.

## Design decisions

Places where the requirements left a gap or pulled in two directions, and the choice made for each. These are settled; changing one is a change to the product.

1. **Fonts vs. offline.** The brand says fonts come from Google Fonts, but the app must work with no internet. This spec bundles the fonts from npm (`@fontsource/instrument-sans`, `instrument-serif`, `jetbrains-mono`, already installed) and loads nothing from Google.
2. **"Money is always shown with its currency".** Decided: every amount is written `$48,000 USD`, compact `$48K USD` on cards and chart axes. This is the most literal reading of the brand; it is noisy in dense tables, so the currency suffix is set in the muted colour and a smaller size there.
3. **The funnel has no stage history to draw on.** The funnel shows how much value reaches each stage, which needs to know which stages a deal passed through, but sample deals have no history and a deal can be dragged straight from New to Won. This spec counts a deal at every stage up to and including its current one: a deal at Proposal adds to New, Qualified and Proposal. Won deals count at every stage. Lost deals are left out, because we don't know how far they got. Recording stage history properly is a possible later change.
4. **What happens to links when a contact is deleted.** An activity can belong to a contact, a deal or both. This spec says: deleting a contact deletes the activities that belong only to that contact; activities that also belong to a deal stay on the deal, with the contact removed; deals that had the contact as their main contact keep existing with no main contact. The confirmation lists the numbers.
5. **Brand guidelines contradict each other in two places.** They say panels have a `#E3E6E8` hairline and also "rounded with no outline", and they mention Sea Green and Marigold, which are not defined anywhere. This spec uses the hairline (it's the specific rule) and ignores the stray colour names. The brand's dark palette (Midnight & Glacier) is used for dark mode; see "Dark mode" under Look and feel.
6. **The brand rules out the usual way to flag a late deal.** A coloured stripe down one edge of a card is banned. A late deal stands out through a red "Late" pill, a red close date, and a full red outline on its pipeline card.
7. **A contact must belong to an organization.** A lead cannot exist without one. This is required, which keeps the "open a contact, see their organization" page simple. Relaxing it later means making one column nullable.
8. **A deal reopened from Won or Lost keeps its close date.** That date is then in the past, so the deal shows as late straight away. That is accurate (the deal is open and past due) and it prompts the salesperson to set a new date. The alternative, clearing the date, would make the field optional everywhere.
9. **Tables load everything and search and sort in the browser.** Right for one person with hundreds of records. It won't scale to tens of thousands; the API would then need paging and server-side search. Noted for the multi-user phase.
10. **The "run it" command needs a one-time install first.** `npm run dev` is the single command, but a fresh checkout needs `npm install` and `uv sync` once. `docs/STATUS.md` says so. Whether that meets "one documented command" for a non-technical person depends on how strictly you read it; a `postinstall` or a `predev` check can cover `uv sync` if you want it.
11. **No sign-in, but the server only listens on `127.0.0.1`.** Otherwise anyone on the same network could read and delete the data. This must stay true until sign-in exists.
12. **Brand colour is mostly grey.** Stages don't get their own colours, so the funnel, the board and the stage pills are told apart by position and label, not by hue. Green and red are used only for Won, Lost, late and overdue. If the board feels flat in review, that's the brand working as written, not a bug.

## Goals and non-goals

Goals: the five sections, four record types, sample data, local run, persistence and a reset command, as described here.

Non-goals: everything listed above under "Not in the product", plus stage history, undo, audit trail, paging, and keyboard shortcuts beyond what the libraries give for free.

## Users and screen size

One salesperson on a laptop or desktop. Designed for 1280 px wide and up, still usable at 1024 px. No phone layout. Light and dark mode both work at these sizes.

## Data model

SQLite file at `data/accountable.db` (already git-ignored). Overridable with the `ACCOUNTABLE_DB` environment variable, which the tests use. SQLAlchemy Core, no raw SQL. The tables are created when the database file is new, and the sample data is loaded at the same moment.

Foreign keys are declared, but SQLite ignores them unless a `PRAGMA` is run, and that would be raw SQL. So every delete cascade is written in application code, inside one transaction. This is also where the counts for the delete confirmation come from, so there is one source of truth for "what goes".

Dates with no time (close date, follow-up date) are stored as ISO `YYYY-MM-DD`. Moments (`occurred_at`, `created_at`) are stored as UTC ISO timestamps and shown in the browser's local time. "Today" always means the local date of the computer running the app. The browser and the server are the same machine, so they agree.

Money is stored as whole US dollars (integer). Cents are not needed for deal sizes.

### organizations

| Column | Type | Notes |
|---|---|---|
| id | integer, primary key | |
| name | text, required | unique, case-insensitive |
| website | text | optional, must look like a URL when given |
| industry | text | optional, free text |
| notes | text | optional |
| created_at | timestamp | |

### contacts

| Column | Type | Notes |
|---|---|---|
| id | integer, primary key | |
| organization_id | integer, required | references organizations |
| first_name, last_name | text, required | shown as one name |
| email | text | optional, must look like an email when given |
| phone | text | optional, free text |
| job_title | text | optional |
| status | text, required | `lead`, `qualified` or `customer`; new records default to `lead` |
| created_at | timestamp | |

### deals

| Column | Type | Notes |
|---|---|---|
| id | integer, primary key | |
| name | text, required | |
| organization_id | integer, required | references organizations |
| contact_id | integer | optional main contact; must belong to the same organization |
| stage | text, required | `new`, `qualified`, `proposal`, `negotiation`, `won`, `lost` |
| value | integer, required | US dollars, 0 or more |
| probability | integer, required | 0 to 100 |
| close_date | date, required | expected date while open, actual date once won or lost |
| position | integer, required | order within its stage, 0 at the top |
| created_at | timestamp | |

### activities

| Column | Type | Notes |
|---|---|---|
| id | integer, primary key | |
| type | text, required | `note`, `call`, `email`, or `stage_change` (system-made only) |
| contact_id | integer | optional |
| deal_id | integer | optional |
| description | text, required | for `stage_change`, e.g. "Moved from Proposal to Negotiation" |
| occurred_at | timestamp, required | defaults to now |
| follow_up_date | date | optional; never set on `stage_change` |
| done | boolean, required | default false; only meaningful with a follow-up date |

At least one of `contact_id` and `deal_id` is set. When an activity is logged from a deal, the deal's main contact is filled in as `contact_id` (if there is one), so it also appears on that contact's timeline. Stage-change entries have only `deal_id`. Users can't create, edit or delete `stage_change` entries on their own; they go when their deal goes.

A contact's timeline is every activity where `contact_id` is that contact, plus every stage-change entry on deals where they are the main contact.

### Rules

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

## API

JSON over HTTP, all under `/api`. The frontend never touches the database. Errors are `{ "detail": "..." }` with 404, 409 or 422.

| Method and path | What it does |
|---|---|
| `GET /api/meta` | Stages (id, label, default probability, open or closed, order), contact statuses, activity types |
| `GET /api/organizations`, `POST` | List all; create |
| `GET/PATCH/DELETE /api/organizations/{id}` | One (with its contacts and deals); edit; delete |
| `GET /api/organizations/{id}/delete-preview` | Counts of what a delete removes |
| `GET /api/contacts`, `POST` | List all (each with organization name); create |
| `GET/PATCH/DELETE /api/contacts/{id}` | One (with organization, deals and timeline); edit; delete |
| `GET /api/contacts/{id}/delete-preview` | Counts |
| `GET /api/deals`, `POST` | List all (each with organization and contact names); create, optionally at a given stage and position |
| `GET/PATCH/DELETE /api/deals/{id}` | One (with timeline); edit; delete |
| `GET /api/deals/{id}/delete-preview` | Counts |
| `POST /api/deals/{id}/move` | Body `{ stage, index }`. Move to the given place in a stage; applies the stage rules above. Returns every deal whose stage or position changed |
| `POST /api/activities` | Log an activity on a contact or deal |
| `PATCH/DELETE /api/activities/{id}` | Edit (including marking a follow-up done); delete |
| `GET /api/dashboard` | All dashboard figures, computed by the backend |

The dashboard figures are computed on the backend in one place, so they can be checked against the data with a plain test. The pipeline board totals are computed in the browser from the deals it holds, so they change the instant a card moves. Both use the same definition of "open" and "expected revenue", and an end-to-end test checks that the board and the dashboard agree.

`GET /api/dashboard` returns:

- `open_pipeline_value`, `open_pipeline_expected`, `open_deal_count`
- `won_this_month` (count and value), `late_deal_count`
- `monthly_won`: the last 12 calendar months including this one, oldest first, each `{ month, deals_won, revenue_won }`, zero-filled. A deal counts in the month of its `close_date` and only while its stage is Won.
- `funnel`: for New, Qualified, Proposal, Negotiation, Won: `{ stage, value, deal_count }` using the cumulative rule in concern 3
- `pipeline_by_stage`: for each open stage, `{ stage, value, expected, deal_count }`
- `recent_activity`: the latest 10 activities of any kind, stage changes included, newest first, each with the contact or deal it belongs to
- `follow_ups`: not-done activities with a follow-up date that is overdue or within the next 14 days, overdue first (oldest due first), then upcoming (soonest first)

## Screens

Routes: `/` Dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. Unknown ids show a plain "not found" page with a link back.

### Shell

A left sidebar with the product name, then the light/dark mode toggle, then Dashboard, Organizations, Contacts, Deals, Pipeline. The toggle is in the sidebar so it is on every page. The current section is marked in the accent colour (Rust in light mode, Glacier in dark). The page content sits on the page background (`#F1F3F3` in light mode). No top-of-page single-line border. Page titles are Instrument Sans in the ink colour (Charcoal in light mode).

**Dark mode toggle.** One control that switches between light and dark, with a text label or accessible name that says which mode it switches to (for example "Switch to dark mode"), reachable by keyboard with a visible focus ring. Light mode is the default on a first visit. The choice is saved in the browser's own storage, with nothing on the backend or in the database, and is applied before the page first paints, so a reload never flashes the wrong mode. The mode applies to every screen, including charts, dialogs, confirmations, error messages, pills and the drag preview of a pipeline card. Light mode looks as it did before dark mode existed, apart from the toggle and the nav sitting slightly lower to make room for it.

### Tables (Organizations, Contacts, Deals)

- A search box above the table, filtering as you type, across every text column shown (for deals that includes organization, contact and stage).
- Click a column heading to sort ascending, again for descending, a third time to return to the default order. The active heading shows an arrow.
- An **Add** button opens a form in a dialog. The same form, filled in, is used for editing.
- Each row has **Edit** and **Delete** buttons. A row's name is a link to its page.
- Delete opens a confirmation that names the record and lists what else will go, from the `delete-preview` endpoint, for example "This also deletes 4 contacts, 6 deals and 19 activities." If nothing else is linked, it says nothing else will be deleted. The confirm button says "Delete" and is red; the other says "Cancel".
- An empty table, or a search with no matches, says so in a sentence and, for the empty table, offers the Add button.

Columns:

| Screen | Columns | Default order | Extras |
|---|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Open deals (count) | Name A to Z | |
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name A to Z | A status filter above the table: All, Lead, Qualified, Customer, each with its count. It combines with the search |
| Deals | Name, Organization, Contact, Stage, Value, Probability, Expected revenue, Close date | Close date, soonest first | Late deals show a red close date and a "Late" pill. Won and Lost show as green and red pills; other stages are neutral pills |

Money and percentages in tables are right-aligned, in JetBrains Mono.

### Detail pages

Each has a header with the record's name, its main fields, and Edit and Delete buttons, then the linked records, then a timeline.

- **Organization**: details and notes; a contacts table (with Add contact, pre-filled with this organization); a deals table (with Add deal, same). Both are small versions of the main tables with edit and delete, without search.
- **Contact**: details with the organization as a link; their deals as a list; **Log activity** button; timeline.
- **Deal**: details with organization and main contact as links, stage, value, probability, expected revenue, close date (with the Late pill if it applies); **Log activity** button; timeline.

**Timeline** (contact and deal pages): entries newest first by `occurred_at`. Each entry shows a type icon and label (Note, Call, Email, or Stage change), the description, the time, and for entries that belong to a deal, a link to the deal. If it has a follow-up, it shows the date (red if overdue and not done) and a checkbox to mark it done. Notes, calls and emails have Edit and Delete; stage changes have neither.

**Log activity form**: type (note, call, email), description, when it happened (defaults to now), optional follow-up date, and a Done checkbox that appears once there is a follow-up date. When opened on a deal, the contact is set to the deal's main contact. When opened on a contact, the deal field is an optional picker of that contact's deals.

### Dashboard

Laid out as a grid, top to bottom:

1. **Four figures:** Open pipeline (value of open deals, and the count), Expected revenue, Won this month (value and count), Late deals (count, red when above zero). Numbers in JetBrains Mono, large; labels in Grey.
2. **Revenue won by month**: a line chart, 12 months, Rust line with the last point marked. Y axis ticks like `$60K`, with "USD" in the axis title; tooltip "March 2026: $62,000 USD from 3 deals".
3. **Deals won by month**: a bar chart, the same 12 months, Rust bars. A short caption says it's a count.
4. **Sales funnel**: a horizontal funnel or stacked horizontal bars, New to Won, each labelled with its value and, beside it, the percentage of the New value that reaches that stage. This is the dashboard's visual of the pipeline, alongside a line chart and a bar chart.
5. **Open pipeline by stage**: a bar per open stage showing its value, with expected revenue as a second, smaller bar (Slate), so the gap between "what's in play" and "what we expect" is visible.
6. **Follow-ups**: a list. Overdue ones show first with a red date and the number of days overdue; upcoming ones show the date. Each row shows the description, the contact or deal it's about (a link), and a checkbox that marks it done; it leaves the list at once. An empty list says "No follow-ups due."
7. **Recent activity**: the last 10 entries, each with type icon, text, link to what it's about, and a relative time ("2 days ago").

Charts use Recharts. Series colours follow the brand: Rust for the main series, Slate `#666B78` for the second, Pale `#C3C7CC` for a third. Green and red are not used in the charts. Pale lines on white are low contrast, so any series that needs reading in Pale also gets direct labels. Every chart has a title and a plain-text summary available to screen readers.

### Pipeline

- Six columns, New, Qualified, Proposal, Negotiation, Won, Lost, in a horizontally scrolling row; each column is at least 220 px wide.
- A summary bar above the board: Open value and Expected revenue, for open deals only.
- Each column header: the stage name, its deal count, its total value and its expected revenue. For Won the expected revenue equals the value; for Lost it is `$0 USD`. These header and summary figures are not included in the "open" totals for Won and Lost.
- Each column has a **+ Add deal** button that opens the deal form with the stage preset (probability defaulted for that stage, close date defaulted to 30 days out for open stages and to today for Won or Lost).
- Cards show the deal name, organization, value, probability, and close date. Late cards get the Late pill, red date and red outline.
- Cards drag between columns and within a column, anywhere in the column, with the mouse or the keyboard (space to pick up, arrows to move, space to drop). The library is `@dnd-kit` (already installed), which provides both.
- On drop, the card and all totals update immediately, then `POST /api/deals/{id}/move` is sent. If it fails, the card goes back and an error message shows. After a refresh the board matches what was dropped.
- A card's name opens the deal page.

### Forms

Dialogs built on Radix Dialog (already installed), with react-hook-form and zod. Focus moves into the dialog and returns on close. Escape closes it. Errors show beside the field. Saving closes the dialog and the list refreshes; no page reload.

- **Organization**: name, website, industry, notes.
- **Contact**: first name, last name, organization (dropdown), email, phone, job title, status.
- **Deal**: name, organization (dropdown), main contact (dropdown, only contacts of the chosen organization, optional), stage, value (USD), probability (%), close date. Changing the stage in the form changes the probability field to the stage default as a preview; the user can then overwrite it. The same preview applies to the close date for Won and Lost.

## Chosen mockup

Three mockups of the dashboard and pipeline were made in `docs/mockups/`. **Mockup B, Funnel first** (`docs/mockups/b-funnel-first.html`, screenshots `b-funnel-first-dashboard.png` and `b-funnel-first-pipeline.png`) is the design that was built. A (Standard) and C (Callout) are not used.

What B means for the layout, within the Screens section above:

- **Dashboard:** the four figures sit in one strip inside a single panel, with thin dividers between them, not as four separate cards. The sales funnel is the largest panel, directly under the strip. Below it, the two charts (revenue won, deals won) sit side by side, then open pipeline by stage with its two-column layout. Follow-ups and recent activity form a right-hand column beside all of that.
- **Pipeline:** a summary strip above the board shows Open value, Expected revenue and the number of open deals. Each column has a header panel (stage, count, value, expected revenue, "+ Add deal" link), and the cards below it are compact.
- **Shell:** a narrower sidebar (200 px) with no panel background or divider line, so the nav sits directly on the page background.
- The mockup is a visual reference only. Where it differs from this spec (the spec's rules on stage colours, late deals, money format and fonts), the spec wins.

## Look and feel

All from the brand skill; this section turns it into build rules.

- **Fonts:** Instrument Sans for headings and body, Instrument Serif only for a tagline or quote (the sidebar tagline, empty-state lines), JetBrains Mono for numbers and identifiers. Bundled from npm.
- **Colour tokens**, defined once as CSS variables, with a light and a dark value for each, and used through Tailwind. Components use the tokens only; there are no per-mode overrides scattered through the code. Dark values come from the brand's Midnight & Glacier palette where it defines one. Where it doesn't, the value is derived in the plan and recorded there (marked "derived" below).

| Token | Light | Dark | Use |
|---|---|---|---|
| accent | `#A74B1F` (white text) | `#75D5E8` (text `#0D1922`) | Primary buttons, current nav item, key chart series, icon rings |
| accent-text | `#893E19` | derived | Accent links and labels on surfaces |
| accent-pale | `#CF9C84` | derived | Dimmed marks |
| accent-tint | `#F8F1ED` | derived | Fill in icon rings, behind accent labels |
| success | `#447D59` / text `#3F7352` / tint `#D3E6D9` | `#6FC29A` / text derived / tint derived | Won, done |
| error | `#C84930` | `#F08A7A` | Lost, Late, overdue, delete button |
| ink | `#21252C` | `#E8F5FA` | Headings |
| body | `#4A4F57` | `#B9CDD9` | Body text |
| muted | `#6B7079` | `#8EA5B3` | Captions; on white, or 18 px and up on the page background (light mode) |
| line-strong / line-pale / hairline | `#666B78` / `#C3C7CC` / `#E3E6E8` | derived; derived; `#2A4556` | Connectors; settled lines; card edges |
| page | `#F1F3F3` | `#0D1922` | Page background |
| surface | `#FFFFFF` | `#172935` | Panels and cards |
| callout | `#1B2027` | `#203644` | The one thing to remember on a page, if used; also raised surfaces such as menus and dialogs in dark mode |
| code | `#15191F` | `#08121A` | Code panel, if used |

  **Contrast wins over the palette.** Every text and control colour in dark mode must meet the same WCAG AA contrast as in light mode, on the surface it sits on. If a dark value from the brand fails on its surface, it is adjusted just enough to pass, and the plan records each adjustment.

- **Panels:** the surface colour (white in light mode), 12 px corners, hairline, soft shadow.
- **Sets of items** (stages, the four dashboard figures, filter options) all use the same style: a surface card with an accent icon ring. To point at one, outline it in the accent and make the others' icons grey. They are never given different colours.
- **Dark mode:** the same layout, fonts and rules in a second set of token values (see the table above). The accent becomes Glacier `#75D5E8` instead of Rust, so wherever this spec says Rust for a current item, key chart series or icon ring, dark mode shows Glacier, with dark text on filled accent buttons. Chart series keep their order: accent for the main series, then the second and third neutrals, whose dark values are derived. Green and red keep their meaning (Won, done; Lost, Late, overdue). Words, not colour alone, still carry Late and Lost. Dialogs, their overlay, the delete confirmation, error messages, tooltips and the focus ring all use the dark tokens.
- **Not used:** a border on one edge of a panel, a single line along the top of the page, heavy gradients.
- **Tone:** plain business English, short labels, no exclamation marks, no jargon. Examples: "Add deal", "No deals match your search.", "Deleting Northwind also deletes 4 contacts, 6 deals and 19 activities." Empty states and errors say what happened and what to do.
- **Accessibility:** text meets WCAG AA contrast on the surface it sits on; every control reachable and usable by keyboard with a visible focus ring; charts have text equivalents; colour is never the only signal (Late and Lost have words, not just red).

## Sample data

Created by `backend/app/seed.py`, used both on a first start with no database and by `npm run seed`. All dates are relative to the day it runs, so there are always deals running late and follow-ups overdue. The seed function takes an optional "today" so tests get the same data every time.

- **10 organizations** across at least six industries (for example software, logistics, healthcare, retail, construction, education, food and drink, energy), with websites and a short note on most.
- **28 contacts**: about 10 leads, 8 qualified, 10 customers, with realistic names, titles, emails and phone numbers. Every organization has at least two.
- **32 deals**: about 5 New, 5 Qualified, 5 Proposal, 4 Negotiation, 9 Won and 4 Lost.
  - Won deals have close dates spread over the past 12 months, with a few in every month so the line and bar charts have shape and an upward trend, and at least two in the current month.
  - Lost deals have close dates in the past 6 months.
  - Open deals have expected close dates from 3 weeks to 5 months ahead, and 4 or 5 of them are 3 to 40 days in the past (late).
  - Values run from about $4,000 to $180,000 USD. Probabilities are the stage defaults except on three or four deals that were set by hand.
  - Positions within each stage are set in a non-alphabetical order, so the order on the board is visibly the stored order.
- **About 70 activities**: a mix of notes, calls and emails spread over the past 90 days, plus a stage-change entry for each Won, Lost and Negotiation deal. About 10 have follow-ups: 4 overdue, 4 due within the coming week, 2 later; 3 more are done.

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

## Later

Not built, and expected to come: sign-in and several users, who-did-what history, making the app available beyond the computer it runs on (deployment to Render), the move to Supabase and Postgres (the Core-only data layer and the lack of SQLite-specific features are there to make that move easier), following the device's own dark mode setting, phone layout, imports and exports, custom stages, reports beyond the dashboard.
