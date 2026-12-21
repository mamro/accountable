# Spec: API

Part of the Accountable spec. The index is in `docs/spec.md`. JSON over HTTP.

## API

JSON over HTTP, all under `/api`. The frontend never touches the database. Errors are `{ "detail": "..." }` with 401, 404, 409, 422 or 503 (503 only when sign-in cannot be checked, see `auth.md`).

Every route needs a signed-in user: the request carries Supabase's access token as `Authorization: Bearer <token>`, and the backend verifies it and takes the user from it, never from the request body. Without a valid token every route answers `401` with "Sign in to continue." (see `auth.md`). Every organization, contact, deal and activity in a response carries `created_by_id`, `created_by_email`, `updated_by_id` and `updated_by_email`, all null for sample data.

| Method and path | What it does |
|---|---|
| `GET /api/meta` | Stages (id, label, default probability, open or closed, order), contact statuses, activity types, and `today` (the server's date) |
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
| `GET /api/search?q=` | The top-bar search: up to 5 matches each of organizations, contacts and deals |

`GET /api/search?q=text` returns `{ organizations, contacts, deals }`, each a list of up to 5 matches ordered by name. Organizations and deals come as `{ id, name }`; contacts as `{ id, name, organization_name }`, and deals also carry `organization_name`. Matching ignores case, finds the text anywhere in an organization name, a deal name, or a contact's first name, last name or full name, treats `%` and `_` as plain characters, and behaves the same on SQLite and Postgres. A blank `q` returns three empty lists.

The dashboard figures are computed on the backend in one place, so they can be checked against the data with a plain test. The pipeline board totals are computed in the browser from the deals it holds, so they change the instant a card moves. Both use the same definition of "open" and "expected revenue", and an end-to-end test checks that the board and the dashboard agree.

`GET /api/dashboard` returns:

- `open_pipeline_value`, `open_pipeline_expected`, `open_deal_count`
- `won_this_month` (count and value), `late_deal_count`
- `monthly_won`: the last 12 calendar months including this one, oldest first, each `{ month, deals_won, revenue_won }`, zero-filled. A deal counts in the month of its `close_date` and only while its stage is Won.
- `funnel`: for New, Qualified, Proposal, Negotiation, Won: `{ stage, value, deal_count }` using the cumulative rule in concern 3
- `pipeline_by_stage`: for each open stage, `{ stage, value, expected, deal_count }`
- `recent_activity`: the latest 10 activities of any kind, stage changes included, newest first, each with the contact or deal it belongs to
- `follow_ups`: not-done activities with a follow-up date that is overdue or within the next 14 days, overdue first (oldest due first), then upcoming (soonest first)
