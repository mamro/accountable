# Spec: Contacts

Part of the Accountable spec. The index is in `docs/spec.md`. Screens and fields for contact records.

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
| created_by_id, created_by_email | text | who added it; empty only for sample data (see `auth.md`) |
| updated_by_id, updated_by_email | text | who last changed it; empty only for sample data |

## Table

| Screen | Columns | Default order | Extras |
|---|---|---|---|
| Contacts | Name, Organization, Job title, Email, Phone, Status | Name A to Z | A status filter above the table: All, Lead, Qualified, Customer, each with its count. It combines with the search |

- **Contact**: details with the organization as a link; their deals as a list; **Log activity** button; timeline.

- **Contact**: first name, last name, organization (dropdown), email, phone, job title, status.
