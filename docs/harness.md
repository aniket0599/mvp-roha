# The build loop

Based on Anthropic's "Harness design for long-running application development"
(https://www.anthropic.com/research/harness-design-long-running-apps).

## Roles

| Role | Who | Writes |
|---|---|---|
| Planner | `planner` subagent, with the founder | `docs/spec.md` updates |
| Generator | Main Claude Code session | Code, `sprints/NN/contract.md`, `sprints/NN/fixes.md` |
| Evaluator | `evaluator` subagent (Playwright) | Contract review, `sprints/NN/qa.md` |
| Final judge | The founder, at real events | Decisions |

Agents talk through files, not memory. Every sprint folder is a full record of what was agreed, built, tested and fixed.

## One sprint, step by step

Start a sprint in Claude Code with: `/sprint 01-community-page`

1. **Propose.** The generator reads `docs/spec.md` and writes `contract.md`: what it will build, what it won't, and numbered acceptance criteria, each testable in a browser.
2. **Agree.** The evaluator reviews the contract. It adds missing criteria (empty states, errors, mobile width, accessibility) and marks it `agreed`. No code before that.
3. **Build.** The generator builds only what the contract says, on branch `sprint/NN-<feature>`.
4. **Run.** The generator starts the app (`npm run dev`) and seeds test data.
5. **Test.** The evaluator uses the app like a host and like a member, in a 390px-wide browser, and checks the database where needed.
6. **Report.** The evaluator writes `qa.md`: every criterion marked pass or fail with evidence, plus bugs with steps to reproduce, and scores against the minimums.
7. **Fix.** The generator fixes what failed and logs it in `fixes.md`.
8. **Re-test.** Back to step 5. Maximum 3 rounds; then stop and summarise for the founder.
9. **Done.** The sprint passes when every criterion passes and every score meets its minimum. Commit, and update the sprint table below.

## Scores (evaluator)

| Area | Minimum (out of 10) | What it checks |
|---|---|---|
| Functionality | 9 | Every contract criterion works in the running app |
| Product depth | 7 | Real flows, not stubs; empty, error and loading states |
| Design | 7 | Follows the design skills and huco's direction; works at 390px |
| Code quality | 7 | Types, no dead code, data rules enforced in the database |

Tune the evaluator by reading its `qa.md` files. Where its judgement differs from yours, edit `.claude/agents/evaluator.md`.

## Sprints for the P0 MVP

| # | Feature | Status |
|---|---|---|
| 00 | Foundations: Supabase, migrations and RLS, auth, legacy move, design tokens, app shell, CI | Passed QA round 2 (28 Nov 2026); Part B waits on founder setup |
| 01 | Sign-in and profile with standing display | Contract proposed |
| 02 | Host web app: create events; member event list | Not started |
| 03 | Request to join: host approval or auto-approve, waitlist, 24 h payment hold; WhatsApp notifications | Not started |
| 04 | Payment stage 1 (after approval): UPI link and QR, unique amounts, host's "Waiting for payment" list with a "Paid" tap, host nudges | Not started |
| 05 | Event page after approval; home-screen install; QR pass | Not started |
| 06 | Check-in at the door; standing goes live | Not started |
| 07 | After the event: mutual waves, host thank-you and feedback, communities, host stats | Not started |
| 08 | Safety basics (block, report, remove member) | Not started |

## Cost note

Anthropic's full harness run cost about $200 for a 6-hour build. Run sprints one at a time, check `qa.md` yourself, and stop the loop if it starts polishing things the spec doesn't ask for.
