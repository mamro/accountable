# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/intent.md`: what we're building
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far

Update `docs/STATUS.md` when you finish a piece of work

## Testing

`npm test` (from the repo root) runs everything in order: Vitest unit tests, pytest API tests, then Playwright end-to-end tests. It stops with a non-zero exit code if any of them fail. Run it before calling a piece of work done.
