# Spec: Sample data

Part of the Accountable spec. The index is in `docs/spec.md`. What the seed creates.

## Sample data

Created by `backend/app/seed.py` and loaded by `npm run seed`. The app doesn't load it by itself. Supabase starts with it: it is loaded once, by hand with `npm run seed --yes`, into the new database, and `npm run seed` loads it again, replacing everything (see `running.md`). All dates are relative to the day it runs, so there are always deals running late and follow-ups overdue. The seed function takes an optional "today" so tests get the same data every time.

- **10 organizations** across at least six industries (for example software, logistics, healthcare, retail, construction, education, food and drink, energy), with websites and a short note on most.
- **28 contacts**: about 10 leads, 8 qualified, 10 customers, with realistic names, titles, emails and phone numbers. Every organization has at least two.
- **32 deals**: about 5 New, 5 Qualified, 5 Proposal, 4 Negotiation, 9 Won and 4 Lost.
  - Won deals have close dates spread over the past 12 months, with a few in every month so the line and bar charts have shape and an upward trend, and at least two in the current month.
  - Lost deals have close dates in the past 6 months.
  - Open deals have expected close dates from 3 weeks to 5 months ahead, and 4 or 5 of them are 3 to 40 days in the past (late).
  - Values run from about $4,000 to $180,000 USD. Probabilities are the stage defaults except on three or four deals that were set by hand.
  - Positions within each stage are set in a non-alphabetical order, so the order on the board is visibly the stored order.
- **No author.** Every sample record and activity has empty author fields, so it shows "Added by Sample data". Records people add afterwards carry their email.
- **About 70 activities**: a mix of notes, calls and emails spread over the past 90 days, plus a stage-change entry for each Won, Lost and Negotiation deal. About 10 have follow-ups: 4 overdue, 4 due within the coming week, 2 later; 3 more are done.
