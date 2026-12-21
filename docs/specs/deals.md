# Spec: Deals

Part of the Accountable spec. The index is in `docs/spec.md`. Screens and fields for deal records. The stage rules are in `docs/specs/data-model.md`; the board is in `docs/specs/pipeline.md`.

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
| created_by_id, created_by_email | text | who added it; empty only for sample data (see `auth.md`) |
| updated_by_id, updated_by_email | text | who last changed it; empty only for sample data |

## Table

| Screen | Columns | Default order | Extras |
|---|---|---|---|
| Deals | Name, Organization, Contact, Stage, Value, Probability, Expected revenue, Close date | Close date, soonest first | Late deals show a red close date and a "Late" pill. Won and Lost show as green and red pills; other stages are neutral pills |

- **Deal**: details with organization and main contact as links, stage, value, probability, expected revenue, close date (with the Late pill if it applies); **Log activity** button; timeline.

- **Deal**: name, organization (dropdown), main contact (dropdown, only contacts of the chosen organization, optional), stage, value (USD), probability (%), close date. Changing the stage in the form changes the probability field to the stage default as a preview; the user can then overwrite it. The same preview applies to the close date for Won and Lost.
