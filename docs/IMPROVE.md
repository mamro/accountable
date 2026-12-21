# Improve the harness

Run this at Deploy, after the review fixes and before the merge.

1. Look at what went wrong on this change: the review's findings, what the person corrected and what the checks caught.
2. For a mistake that has happened twice, add the correction to AGENTS.md or docs/REVIEW.md, or suggest a change to docs/STANDARDS.md for the person to make. If a tool can catch it, add it to the checks instead.
3. Run `git diff main --stat` and look for files outside this change's plan, such as screenshots or lockfiles rewritten by a test run. Restore them.
4. Remove anything out of date, including lines in docs/STATUS.md and docs/spec.md that the change made stale. Search them for the old wording (colour names, "not in the product" lists, test counts).
5. Improve this file, so that the next round makes a better change. Keep this as the last step.
