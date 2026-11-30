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

Re-planned 30 Nov 2026. Hosting, joining and paying must work on production by 7 Dec; the link goes out 8 Dec; freeze 11 Dec, 6 pm.

| # | Feature | Dates | Status |
|---|---|---|---|
| 00 | Foundations: Supabase, migrations and RLS, auth, legacy move, design tokens, app shell, CI | 23–28 Nov | Passed QA round 2 (28 Nov); PR to main |
| 01 | Sign-in with Google and profile with standing | 30 Nov–1 Dec | Passed QA round 2 (30 Nov); founder's real Google sign-in still to do; B4 (no-store on redirects) carried to 02 |
| 02 | Host experience: create and edit an event (cover and photos, details, price and UPI ID, capacity, approval, one question), poster preview, share link, host dashboard (requests with amount and UPI reference, going list) | 2–4 Dec | Not started |
| 03 | Join, pay (UPI link, unique amount, reference and screenshot), request, approve or decline; you're in; guest list; notification emails (local mail catcher) | 4–5 Dec | Not started |
| 04 | Production: hosted Supabase, Google sign-in, Workspace SMTP, Vercel; the founder sets up 5–6 Dec | 6 Dec | Not started |
| 05–07 lite | Check-in by tap, reminder email, waves, report, block, remove member, host update email | 8–10 Dec | Not started |
| — | Freeze | 11 Dec, 6 pm | |

## Cost note

Anthropic's full harness run cost about $200 for a 6-hour build. Run sprints one at a time, check `qa.md` yourself, and stop the loop if it starts polishing things the spec doesn't ask for.
