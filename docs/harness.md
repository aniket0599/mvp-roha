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

Source of truth: "Revised plan for the first event on 12 Dec" in `docs/architecture.md`. **Real deadline: hosting, joining and paying work on production by 7 Dec.** The link goes out 8 Dec; freeze 11 Dec, 6 pm; first event 12 Dec.

| # | Feature | Dates | Status |
|---|---|---|---|
| 00 | Foundations: Supabase, migrations and RLS, auth, legacy move, design tokens, app shell, CI | 23–28 Nov | Done (merged, PR #2) |
| 01 | Sign-in with Google and profile with standing | 30 Nov–1 Dec | Done (merged, PR #3). Founder's real Google sign-in still to do |
| 02 | Host experience: create and edit an event (cover plus up to 6 photos, title, date and time, venue name and address, description, what to expect, who it's for, price and UPI ID, capacity, approval on or off, one custom question), poster preview as guests see it, share link, host dashboard (requests with amount and UPI reference, going list, edit), event list for members. Carries B4 (no-store redirects) | 2–4 Dec | Done (merged, PR #4); carries R2-1 (OG date sticker width) |
| 03 | Join and pay: UPI link for the price, 12-digit reference or screenshot, the host's question, request; host approves (= in) or declines; you're in page with venue, time, what to expect and guest list; emails at each step, including welcome | 4–5 Dec | Passed QA round 2 (3 Dec); carries R2-1 (Pay button on a phone held sideways); shared-community tags pending founder |
| 04 | Go live (founder setup): hosted Supabase, Google OAuth for production, Vercel on huco.space, Workspace SMTP, CI; first deploy 6 Dec | 5–6 Dec | Not started |
| 05 | Approve first, then pay; host profile with Verified badge; richer member profile (pitch, weekends, Instagram/LinkedIn private to hosts) | 5–7 Dec | Passed QA round 2 (5 Dec); migrations to push to huco-prod after merge |
| — | Host walkthrough on production: real event, full paid join on real phones | 7 Dec | |
| 06 lite | Check-in by tapping names, reminder email, mutual waves, report, block, remove member, host update email  (waves parked 23 Dec) | 8–10 Dec | Not started |
| — | Freeze (6 pm; reminder email goes out) | 11 Dec | |
| — | First event; waves open that night | 12 Dec | |
| 07 | People profiles: birthday, what you do, interests, prompt, bio for all; How people see you, completeness, Show me in People | 24–26 Dec | Live on production 29 Dec (pull request 12), without the member email, by the founder's choice; founder UAT next |
| 08 | People tab: full-screen people, reasons, Would love to meet, mutual pop-up, report and block; host marks who came | From 29 Dec, no fixed release date | Part A (who came) passed QA in round 4 (31 Dec; extra round allowed by the founder), not released; part B not started |
| — | Production release and freeze (6 pm IST) | 31 Dec | |
| — | Baking workshop | 2 Jan | |

## Cost note

Anthropic's full harness run cost about $200 for a 6-hour build. Run sprints one at a time, check `qa.md` yourself, and stop the loop if it starts polishing things the spec doesn't ask for.
