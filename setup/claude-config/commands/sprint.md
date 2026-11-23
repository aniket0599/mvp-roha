---
description: Run one huco sprint through the planner/generator/evaluator loop
argument-hint: <NN-feature, e.g. 01-community-page>
---

Run sprint `$ARGUMENTS` by following `docs/harness.md` exactly.

1. Read `CLAUDE.md`, `docs/spec.md`, `docs/harness.md`.
2. If `sprints/$ARGUMENTS/contract.md` doesn't exist, write it (proposed). If it is not `Status: agreed`, ask the `evaluator` subagent to review it, and iterate until it is agreed. Show me the agreed contract and wait for my OK before building.
3. Create branch `sprint/$ARGUMENTS`. Build only what the contract says. For any UI, load the `frontend-design` and `apple-design` skills first.
4. Start the app, seed test data, and check your own work.
5. Ask the `evaluator` subagent to test the running app and write `qa.md`.
6. If it fails, fix, log the fixes in `fixes.md`, and ask for a re-test. Stop after 3 rounds.
7. When it passes, commit, update the sprint table in `docs/harness.md`, and give me a 5-line summary: what works, what doesn't, what you'd want me to check by hand.
