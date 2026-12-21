# Spec: Organizations

Part of the Accountable spec. The index is in `docs/spec.md`. Screens and fields for organization records.

### organizations

| Column | Type | Notes |
|---|---|---|
| id | integer, primary key | |
| name | text, required | unique, case-insensitive |
| website | text | optional, must look like a URL when given |
| industry | text | optional, free text |
| notes | text | optional |
| created_at | timestamp | |
| created_by_id, created_by_email | text | who added it; empty only for sample data (see `auth.md`) |
| updated_by_id, updated_by_email | text | who last changed it; empty only for sample data |

## Table

| Screen | Columns | Default order | Extras |
|---|---|---|---|
| Organizations | Name, Industry, Website, Contacts (count), Open deals (count) | Name A to Z | |

- **Organization**: details and notes; a contacts table (with Add contact, pre-filled with this organization); a deals table (with Add deal, same). Both are small versions of the main tables with edit and delete, without search.

- **Organization**: name, website, industry, notes.
