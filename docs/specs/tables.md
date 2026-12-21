# Spec: Tables and detail pages

Part of the Accountable spec. The index is in `docs/spec.md`. Behaviour shared by the Organizations, Contacts and Deals tables, and by the detail pages. The columns are in each record's own file.

## Tables (Organizations, Contacts, Deals)

- A search box above the table, filtering the rows already loaded in the browser as you type (the top-bar search is separate; see `search.md`), across every text column shown (for deals that includes organization, contact and stage).
- Click a column heading to sort ascending, again for descending, a third time to return to the default order. The active heading shows an arrow.
- An **Add** button opens a form in a dialog. The same form, filled in, is used for editing.
- Each row has **Edit** and **Delete** buttons. A row's name is a link to its page.
- Delete opens a confirmation that names the record and lists what else will go, from the `delete-preview` endpoint, for example "This also deletes 4 contacts, 6 deals and 19 activities." If nothing else is linked, it says nothing else will be deleted. The confirm button says "Delete" and is red; the other says "Cancel".
- An empty table, or a search with no matches, says so in a sentence and, for the empty table, offers the Add button.

Money and percentages in tables are right-aligned, in JetBrains Mono. The tables have no column for who added a record; that shows on the detail page.

## Detail pages

Each has a header with the record's name, its main fields, a line saying who added it ("Added by ana@example.com", or "Added by Sample data") and, when someone else changed it last, "Last changed by bo@example.com", and Edit and Delete buttons, then the linked records, then a timeline. Each timeline entry carries the same lines in small muted text.
