<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Learning project workflow

- The user owns the reasoning and core implementation. Ask one design question
  at a time, wait for the answer, and do not reveal or implement a fix ahead of
  the learner's chosen step. Supporting scaffolding and experiments are allowed.
- Preserve the learning order in Git. Each completed learning checkpoint must
  update README.md and be committed with a clear lesson-oriented message.
- README.md is the handbook: capture the question, learner proposal, prediction,
  reproduction commands, observed result, explanation, and unresolved next step.
  Distinguish discussion from implemented behaviour and predictions from evidence.
- Keep failed approaches visible in earlier commits. Do not squash, backdate,
  amend published learning history, or retroactively claim a test was run.
- Current checkpoint: check-then-save allows competing requests to save
  overlapping active bookings. The learner observed two HTTP 201 responses.
  Row locks, exclusion constraints, and serializable transactions have only been
  discussed; the learner has not yet chosen or implemented a fix.
- Commit only project files. Never commit .env, database contents, credentials,
  node_modules, or build output. Keep the GitHub repository private unless the
  user explicitly requests a visibility change.
- The user authorized maintaining this repository as learning progresses. Commit
  and push completed checkpoints to the configured origin when access permits;
  do not create a recurring automation for this workflow.
