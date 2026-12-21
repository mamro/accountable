# Spec: Dashboard

Part of the Accountable spec. The index is in `docs/spec.md`. The home screen.

## Dashboard

Laid out as a grid, top to bottom:

1. **Four figures:** Open pipeline (value of open deals, and the count), Expected revenue, Won this month (value and count), Late deals (count, red when above zero). Numbers in JetBrains Mono, large; labels in Grey.
2. **Revenue won by month**: a line chart, 12 months, Rust line with the last point marked. Y axis ticks like `$60K`, with "USD" in the axis title; tooltip "March 2026: $62,000 USD from 3 deals".
3. **Deals won by month**: a bar chart, the same 12 months, Rust bars. A short caption says it's a count.
4. **Sales funnel**: a horizontal funnel or stacked horizontal bars, New to Won, each labelled with its value and, beside it, the percentage of the New value that reaches that stage. This is the dashboard's visual of the pipeline, alongside a line chart and a bar chart.
5. **Open pipeline by stage**: a bar per open stage showing its value, with expected revenue as a second, smaller bar (Slate), so the gap between "what's in play" and "what we expect" is visible.
6. **Follow-ups**: a list. Overdue ones show first with a red date and the number of days overdue; upcoming ones show the date. Each row shows the description, the contact or deal it's about (a link), and a checkbox that marks it done; it leaves the list at once. An empty list says "No follow-ups due."
7. **Recent activity**: the last 10 entries, each with type icon, text, link to what it's about, and a relative time ("2 days ago").

Charts use Recharts. Series colours follow the brand: Rust for the main series, Slate `#666B78` for the second, Pale `#C3C7CC` for a third. Green and red are not used in the charts. Pale lines on white are low contrast, so any series that needs reading in Pale also gets direct labels. Every chart has a title and a plain-text summary available to screen readers.
