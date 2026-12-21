# Spec: Shell and screens

Part of the Accountable spec. The index is in `docs/spec.md`. Screen size, routes and the page shell.

## Users and screen size

A small team, each on a laptop or desktop. Designed for 1280 px wide and up, still usable at 1024 px. No phone layout. Light and dark mode both work at these sizes.

## Screens

Routes: `/` Dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. Unknown ids show a plain "not found" page with a link back.

Signed out, every one of these addresses shows the sign-in screen instead (see `auth.md`), and after signing in the person lands on the page they asked for. While the app is still working out whether someone is signed in, it shows a plain loading state, never a flash of the sign-in screen.

## Shell

A left sidebar with the product name, then Dashboard, Organizations, Contacts, Deals, Pipeline. The current section is marked in the accent colour (Rust in light mode, Glacier in dark). The sidebar has no panel background or divider line.

Above the page content runs a **top bar** with the search box (see `search.md`) and, at the right, the user menu button. The top bar sits on the page background with no border line under it. The page content sits on the page background (`#F1F3F3` in light mode). Page titles are Instrument Sans in the ink colour (Charcoal in light mode).

**User menu.** A round button showing the person's initials, in the accent colour. The initials come from the email: the first letters of the first two parts of the name before the `@` (split at dots, dashes and underscores), or the first two letters when there is one part, in capitals. `ana.lopez@example.com` shows AL; `ana@example.com` shows AN. The button has the accessible name "Account menu". It opens a menu with, from the top:

1. The signed-in email, as a label.
2. **Theme**: three choices, Light, Dark and System, with the current one marked.
3. **Sign out**.

The menu opens and closes with the mouse and the keyboard (arrows move, Enter chooses, Escape closes and returns focus to the button) and has a visible focus ring.

**Theme.** The theme is chosen in the user menu; there is no toggle in the sidebar. Light is the default on a first visit. System follows the device's own light or dark setting, and changes with it while the app is open. The choice is saved in the browser's own storage, with nothing on the backend or in the database, and is applied before the page first paints, so a reload never flashes the wrong mode. The mode applies to every screen, including the sign-in screen, charts, dialogs, confirmations, error messages, pills, menus, the search dropdown and the drag preview of a pipeline card.
