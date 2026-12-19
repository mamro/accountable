# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: what the product is and does today. Read this first
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/REVIEW.md`: the review policy
- `docs/STANDARDS.md`: the coding standards every change must follow
- `docs/changes/<branch name>/`: one folder per change, named after its git branch, with that change's `intent.md` (what it's for) and `plan.md` (how it gets built)

Read only the folder for the current change, the one matching the current branch. Don't read the other change folders; they are history, and `docs/spec.md` already describes the product as it stands.

Update `docs/STATUS.md` when you finish a piece of work

## Testing

`npm test` (from the repo root) runs everything in order: Vitest unit tests, pytest API tests, then Playwright end-to-end tests. It stops with a non-zero exit code if any of them fail. Run it before calling a piece of work done.
