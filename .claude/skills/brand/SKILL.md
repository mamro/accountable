---
name: brand
description: Brand guidelines (fonts, colours, surfaces, tone). Use for any UI work, including pages, components, styling, charts and copy shown to users.
---

# Brand

## Fonts

From Google Fonts:

- **Headings and body**: Instrument Sans
- **Accent (a tagline or a quote)**: Instrument Serif
- **Code, numbers and identifiers**: JetBrains Mono

## Colors

One accent, neutral ink, and two signal colours. Most of the screen is grey and white; colour marks what matters.

- **Accent**: Rust `#A74B1F`, white text. Icon rings, outlines, important arrows, the current item or section, section numbers
- **Accent text**: Deep Rust `#893E19`. Rust-coloured labels and links on white or light surfaces
- **Accent pale**: Clay `#CF9C84`. Dimmed accent, settled arrows, secondary marks
- **Accent tint**: Blush `#F8F1ED`. Fill inside icon rings and behind rust labels
- **Success / allowed**: Green `#447D59`, white text; green text `#3F7352`; tint `#D3E6D9`
- **Error / blocked**: Red `#C84930`, white text
- **Ink (headings)**: Charcoal `#21252C`
- **Body text**: Slate `#4A4F57`
- **Secondary text**: Grey `#6B7079`. Captions, sub-labels, footers (use on white, or at 18 px and up on the page background)
- **Lines**: arrows and connectors `#666B78`; pale lines and settled connectors `#C3C7CC`; card hairline `#E3E6E8`
- **Breadcrumb**: past sections `#7D828A`, current section Rust, future sections `#B5B8BD` (decorative only, never body text)

### Using colour on a set of items

Items that sit side by side (pipeline stages, tiles, options) all use the same style: white cards with a Rust icon ring. To point to one item, give it a Rust outline and turn the others' icons grey. Don't give each item a different colour.

For chart series, use Rust for the series that matters, Slate `#666B78` second and Pale `#C3C7CC` third. Use green and red only when the series means good or bad.

## Surfaces

- **Light mode**: page background `#F1F3F3`; white `#FFFFFF` panels and cards with a `#E3E6E8` hairline, a soft shadow and 12 px corners
- **Callout bar** (the one thing to remember): `#1B2027`, white text
- **Code panel**: `#15191F`
- **Dark mode** (Midnight & Glacier): page background `#0D1922`; cards `#172935` with a `#2A4556` hairline; raised surfaces and callouts `#203644`; body text `#B9CDD9`; headings `#E8F5FA`; secondary text `#8EA5B3`; accent Glacier `#75D5E8` (text on accent `#0D1922`); green `#6FC29A`; red `#F08A7A`; code panel `#08121A`


Panels are rounded with no outline. Sea Green and Marigold are too bright for small text, so darken them for headings and body copy on light backgrounds and lighten them on dark ones.

## Avoid

Avoid borders on one edge of panels, or single-line borders at top of page.
Avoid over-use of gradient fills.

## Tone

Plain business English. Short labels, no jargon, no exclamation marks. Money is always shown with its currency.
Down-to-earth language without LLM smells like "It's not X. It's Y." and overly profound pithy statements where not needed.