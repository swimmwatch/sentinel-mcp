# Issue tracker: local Markdown

“Publish” means write a local file, not an external issue.
- Spec: `.scratch/<feature-slug>/spec.md`.
- Tickets: `.scratch/<feature-slug>/issues/<NN>-<slug>.md`, one per file, numbered from `01` with blockers first.
- Record `Blocked by:` and `Status:` in each ticket. Use `ready-for-agent` for an approved ticket and `resolved` when its acceptance criteria are met.
- Fetch a ticket by reading its file. Append discussion under `## Comments`.
