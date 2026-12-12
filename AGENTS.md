# The Everything Factory Incremental (TEFI)

These instructions apply only to TEFI development, including `game/` and its
supporting files. Unrelated work on the separate Everything Factory Tracker
application is outside this scope.

## Before work

- Read `game/AGENTS.md` and consult the latest owner-approved TEFI Master
  Development Protocol in Notion. Find it by title in the owner's knowledge
  base or use the reference supplied by the owner.
- ChatGPT prepares complete GAME tickets in chat and reviews completion
  reports. It does not access GitHub directly. Astra implements the approved
  scope and submits the PR. **Only the owner merges. Never auto-merge.**
- Require a complete, owner-approved GAME ticket and permission to start
  before implementing game changes. Verify the base and ticket prerequisites.
  Check the relevant Game Bible, roadmap, code and tests. Report missing
  prerequisites and contradictions. Pause affected work until resolved.
  Never invent rules or let historical notes silently override confirmed
  behaviour or explicit owner decisions.
- If a required tool or reference is unavailable, report the gap. Keep local
  safeguards in force, use permitted local tools where sufficient and stop
  affected work if essential information is missing. Never bypass restrictions.

## Implementation and verification

- Preserve the vanilla HTML/CSS/JavaScript architecture, gameplay calculations,
  save compatibility, atomic writes and exact Retry, test infrastructure and
  GitHub Pages hosting. Changes require explicit owner approval.
- Use least privilege. Keep secrets and private workspace details out of
  public files and evidence. Do not introduce external services, paid
  dependencies, instrumentation or infrastructure changes without approval.
- Assess relevant Superpowers skills. Use test-driven development for behaviour
  changes, systematic debugging for defects, structured review handling and
  verification before completion. Avoid redundant planning. Parallel agents
  and subagent workflows require separate owner approval.
- Apply the protocol's quality standards to the affected scope. Check input
  validation, precision, saves, recovery, performance and maintainability.
  Use existing scripts and deterministic tests. Verify UI changes in Chromium
  at the required viewports, including keyboard access and reduced motion.
  Preserve mandatory checks and verify CI on the final commit.
- Report the ticket, scope, files, PR, commit, test commands and results,
  CI link, applicable visual evidence and limitations. Distinguish review,
  approval, merge and deployment. Stop for owner review.

## Tracking

Search Linear before creating an issue. Keep one issue per approved GAME
ticket with both GAME and CAS identifiers. Record verified branch, PR, commit,
test and deployment evidence. Use Backlog for proposals, Todo for approved
work awaiting start and In Progress through review and release checks.
Use Done only after verified merge and applicable checks and deployment.
Use Canceled for abandoned work and Duplicate for superseded copies.

Limit Notion updates to confirmed decisions, durable knowledge, approved
mechanics and verified status or evidence. Preserve version history and
provenance, distinguish proposals from approvals and omit routine logs.
