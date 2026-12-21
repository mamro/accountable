# Spec: Shell and screens

Part of the Accountable spec. The index is in `docs/spec.md`. Screen size, routes and the page shell.

## Users and screen size

One salesperson on a laptop or desktop. Designed for 1280 px wide and up, still usable at 1024 px. No phone layout. Light and dark mode both work at these sizes.

## Screens

Routes: `/` Dashboard, `/organizations`, `/organizations/:id`, `/contacts`, `/contacts/:id`, `/deals`, `/deals/:id`, `/pipeline`. Unknown ids show a plain "not found" page with a link back.

## Shell

A left sidebar with the product name, then the light/dark mode toggle, then Dashboard, Organizations, Contacts, Deals, Pipeline. The toggle is in the sidebar so it is on every page. The current section is marked in the accent colour (Rust in light mode, Glacier in dark). The page content sits on the page background (`#F1F3F3` in light mode). No top-of-page single-line border. Page titles are Instrument Sans in the ink colour (Charcoal in light mode).

**Dark mode toggle.** One control that switches between light and dark, with a text label or accessible name that says which mode it switches to (for example "Switch to dark mode"), reachable by keyboard with a visible focus ring. Light mode is the default on a first visit. The choice is saved in the browser's own storage, with nothing on the backend or in the database, and is applied before the page first paints, so a reload never flashes the wrong mode. The mode applies to every screen, including charts, dialogs, confirmations, error messages, pills and the drag preview of a pipeline card. Light mode looks as it did before dark mode existed, apart from the toggle and the nav sitting slightly lower to make room for it.
