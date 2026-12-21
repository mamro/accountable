# Spec: Search

Part of the Accountable spec. The index is in `docs/spec.md`. The search box in the top bar.

## Top-bar search

A search box in the top bar on every screen, with the placeholder "Search organizations, contacts and deals". It finds any organization, contact or deal, whichever page you are on.

- The search runs on the server (`GET /api/search`, see `api.md`), so it covers records the current page hasn't loaded. It starts shortly after typing pauses, and answers that arrive late for text that has since changed are ignored.
- Typing part of a name finds it, in any case: "north" finds "Northwind". It matches an organization's name, a deal's name, and a contact's first name, last name or the two together. It works the same on SQLite and Postgres. The characters `%` and `_` count as themselves.
- Results open in a dropdown under the box, grouped as **Organizations**, **Contacts** and **Deals**, in that order. A group with no matches isn't shown. Each group shows up to five matches. A contact row shows the name and, below it in muted text, the organization; a deal row shows the name and its organization.
- Picking a result, by click or by Enter on the highlighted row, opens that record's page and clears the box. Arrow keys move through the rows across groups; Escape closes the dropdown. The box is an accessible combobox: it announces the number of results and the highlighted row.
- With nothing typed, nothing shows. With no matches, the dropdown says "Nothing matches" followed by the text typed. If the request fails, it says "Search isn't working. Try again."

The search boxes above the Organizations, Contacts and Deals tables stay as they are: they filter the rows already in the browser (see `tables.md`).
