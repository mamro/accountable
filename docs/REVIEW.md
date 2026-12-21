# Review policy

Every change is reviewed against this policy before it merges. The reviewer reports its findings and doesn't change any code.

## Passes

Make a separate pass over every change for each of these:

- **Bugs:** the code does what it's meant to, including when something goes wrong.
- **Security:** no secrets or personal data are exposed, and nobody can do what they shouldn't.
- **Matches the spec and plan.md:** the change does what `docs/spec.md`, the area files in `docs/specs/` that it touches, and plan.md say, with nothing missing and nothing extra.
- **Undocumented behavior:** flag any code that `docs/spec.md` and the area files in `docs/specs/` don't describe. Either the affected area files (and spec.md, if its summary or index changed) are updated in the same change, or the code goes.
- **Matches STANDARDS.md:** check the change against `docs/STANDARDS.md` and flag anything that breaks it.

## Important

An Important finding must be fixed before the change merges. A finding is Important if the change breaks behavior that should work, leaks data or breaks a rule in AGENTS.md.

## Nits

A nit is a small point, such as style or naming, that doesn't block the merge. Report at most five per review.
