# Spec: Look and feel

Part of the Accountable spec. The index is in `docs/spec.md`. The chosen mockup, the brand rules, colour tokens and dark mode.

## Chosen mockup

Three mockups of the dashboard and pipeline were made in `docs/mockups/`. **Mockup B, Funnel first** (`docs/mockups/b-funnel-first.html`, screenshots `b-funnel-first-dashboard.png` and `b-funnel-first-pipeline.png`) is the design that was built. A (Standard) and C (Callout) are not used.

What B means for the layout, within the Screens section above:

- **Dashboard:** the four figures sit in one strip inside a single panel, with thin dividers between them, not as four separate cards. The sales funnel is the largest panel, directly under the strip. Below it, the two charts (revenue won, deals won) sit side by side, then open pipeline by stage with its two-column layout. Follow-ups and recent activity form a right-hand column beside all of that.
- **Pipeline:** a summary strip above the board shows Open value, Expected revenue and the number of open deals. Each column has a header panel (stage, count, value, expected revenue, "+ Add deal" link), and the cards below it are compact.
- **Shell:** a narrower sidebar (200 px) with no panel background or divider line, so the nav sits directly on the page background.
- **Top bar:** added after the mockup. Search at the left and the user menu button at the right, on the page background, with no line under it.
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
- **Dark mode:** chosen in the user menu as Light, Dark or System (see `shell.md`). The same layout, fonts and rules in a second set of token values (see the table above). The accent becomes Glacier `#75D5E8` instead of Rust, so wherever this spec says Rust for a current item, key chart series or icon ring, dark mode shows Glacier, with dark text on filled accent buttons. Chart series keep their order: accent for the main series, then the second and third neutrals, whose dark values are derived. Green and red keep their meaning (Won, done; Lost, Late, overdue). Words, not colour alone, still carry Late and Lost. Dialogs, their overlay, the delete confirmation, error messages, tooltips and the focus ring all use the dark tokens.
- **Menu, search dropdown and sign-in screen:** menus and the search dropdown are raised panels: the surface colour (the callout token in dark mode), 12 px corners, hairline, soft shadow. The highlighted row uses the accent tint (a subtle accent in dark mode). The user menu button is a filled accent circle with the initials in the accent's text colour. The sign-in screen is one centred panel on the page background, with the product name, the Instrument Serif tagline and the two fields.
- **Not used:** a border on one edge of a panel, a single line along the top of the page, heavy gradients.
- **Tone:** plain business English, short labels, no exclamation marks, no jargon. Examples: "Add deal", "No deals match your search.", "Deleting Northwind also deletes 4 contacts, 6 deals and 19 activities." Empty states and errors say what happened and what to do.
- **Accessibility:** text meets WCAG AA contrast on the surface it sits on; every control reachable and usable by keyboard with a visible focus ring; charts have text equivalents; colour is never the only signal (Late and Lost have words, not just red).
