# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a short summary of what the product is and does today, with an index of the areas. Read this first
- `docs/specs/`: one file per product area (deals, contacts, pipeline and so on) with the detail. Read only the area files the current change touches
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: the review policy
- `docs/STANDARDS.md`: the coding standards every change must follow
- `docs/IMPROVE.md`: follow it at Deploy, after the review fixes and before the merge
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, with that change's `intent.md` (what it's for) and `plan.md` (how it gets built)

Read only the folder for the current change, the one matching the current branch. Don't read the other change folders; they are history, and `docs/spec.md` and the area files in `docs/specs/` already describe the product as it stands.

Update `docs/STATUS.md` when you finish a piece of work.

Keep the spec up to date in the same change: update every area file in `docs/specs/` that the change affects, and `docs/spec.md` too if its summary or index no longer matches

## Testing

`npm test` (from the repo root) runs everything in order: Vitest unit tests, pytest API tests, then Playwright end-to-end tests. It stops with a non-zero exit code if any of them fail. Run it before calling a piece of work done.

## Checks

`npm run check` (from the repo root) runs Prettier and ESLint, ruff, the complexity limit of 15, tsc and ty, gitleaks, then `npm test` with at least 80% unit test coverage. It fails if any step fails. Run it before calling a piece of work done. `npm run check:quick` is the same without the end-to-end tests, and it is what CI runs on every push (`.github/workflows/ci.yml`), so CI never runs the end-to-end tests: run the full `npm run check` locally. `npm run format` fixes the formatting. `npm test` rewrites the proof screenshots in `docs/changes/dark-mode/`. Run `git checkout -- docs/changes/dark-mode` before finishing, so a change doesn't edit an older change's folder.

Don't weaken a rule to make it pass; if a rule doesn't suit the project, ask first.
