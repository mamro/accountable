# Spec: Activities

Part of the Accountable spec. The index is in `docs/spec.md`. The activity record, the timeline and the log form.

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
| created_by_id, created_by_email | text | who added it; empty only for sample data (see `auth.md`) |
| updated_by_id, updated_by_email | text | who last changed it; empty only for sample data |

At least one of `contact_id` and `deal_id` is set. When an activity is logged from a deal, the deal's main contact is filled in as `contact_id` (if there is one), so it also appears on that contact's timeline. Stage-change entries have only `deal_id`. Users can't create, edit or delete `stage_change` entries on their own; they go when their deal goes.

A contact's timeline is every activity where `contact_id` is that contact, plus every stage-change entry on deals where they are the main contact.

**Timeline** (contact and deal pages): entries newest first by `occurred_at`. Each entry shows a type icon and label (Note, Call, Email, or Stage change), the description, the time, and for entries that belong to a deal, a link to the deal. If it has a follow-up, it shows the date (red if overdue and not done) and a checkbox to mark it done. Each entry also says who added it, and who last changed it when that is someone else (see `auth.md`); a stage change shows the person who moved the deal. Notes, calls and emails have Edit and Delete; stage changes have neither.

**Log activity form**: type (note, call, email), description, when it happened (defaults to now), optional follow-up date, and a Done checkbox that appears once there is a follow-up date. When opened on a deal, the contact is set to the deal's main contact. When opened on a contact, the deal field is an optional picker of that contact's deals.
