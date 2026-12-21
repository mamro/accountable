# Spec: Pipeline

Part of the Accountable spec. The index is in `docs/spec.md`. The board.

## Pipeline

- Six columns, New, Qualified, Proposal, Negotiation, Won, Lost, in a horizontally scrolling row; each column is at least 220 px wide.
- A summary bar above the board: Open value and Expected revenue, for open deals only.
- Each column header: the stage name, its deal count, its total value and its expected revenue. For Won the expected revenue equals the value; for Lost it is `$0 USD`. These header and summary figures are not included in the "open" totals for Won and Lost.
- Each column has a **+ Add deal** button that opens the deal form with the stage preset (probability defaulted for that stage, close date defaulted to 30 days out for open stages and to today for Won or Lost).
- Cards show the deal name, organization, value, probability, and close date. Late cards get the Late pill, red date and red outline.
- Cards drag between columns and within a column, anywhere in the column, with the mouse or the keyboard (space to pick up, arrows to move, space to drop). The library is `@dnd-kit` (already installed), which provides both.
- On drop, the card and all totals update immediately, then `POST /api/deals/{id}/move` is sent. If it fails, the card goes back and an error message shows. After a refresh the board matches what was dropped.
- A card's name opens the deal page.
