# huco — working rules for Claude

huco engineers serendipity: small, recurring communities where status comes from showing up.
The full MVP spec is `docs/spec.md`. Read it before any build work.

## North star (do not lose this)

- North-star metric: repeat connections, meaning pairs who met at a huco event and attend an event together again within 30 days, per 100 attendees.
- The MVP exists to prove two things with 5–10 Gurgaon hosts: hosts run their events on huco, and members come back and keep the people they meet.
- Build only what is P0 in `docs/spec.md`. Anything else goes to `docs/parking-lot.md`, not into code.
- If a request drifts from the north star, say so before building it.

## How we build: the harness

We follow Anthropic's planner / generator / evaluator pattern
(https://www.anthropic.com/research/harness-design-long-running-apps). The loop for each feature is in `docs/harness.md`. In short:

1. **Planner:** `docs/spec.md` (written with the founder). New features go through the `planner` subagent first.
2. **Sprint contract:** before any code, write `sprints/NN-<feature>/contract.md` with testable criteria. The `evaluator` subagent must approve it.
3. **Generator:** the main session builds one feature per sprint, commits with git, and checks its own work.
4. **Evaluator:** the `evaluator` subagent runs the app with Playwright, tests it as a host and as a member, and writes `qa.md`. Any criterion below its minimum fails the sprint.
5. Fix, then re-test. At most 3 rounds, then stop and report to the founder.

Never mark a sprint done because the code "looks right". Done means the evaluator passed it in a running app.

## Design work

Every time we design or change UX/UI, load and follow both skills before designing:

- `frontend-design` (`.claude/skills/frontend-design/SKILL.md`): distinctive visual direction, type, copy.
- `apple-design` (`.claude/skills/apple-design/SKILL.md`): Apple Human Interface Guidelines review, accessibility, platform conventions. Load only the `references/hig/*.md` pages relevant to the screen.

Use `frontend-design` for the direction and `apple-design` to review the result. Where they disagree, accessibility and clarity win.

**huco's design direction is "Invite" (chosen 23 Nov 2026). Read `docs/design-direction.md` before any UI work and follow it exactly.** In short: playful and upmarket like a party invite (after Partiful); events are posters with huge condensed titles; standing is passport stamps; one loud thing per screen; at most one short sentence per screen; Night #160F2B background with Lilac, Mint and Sun posters; Bricolage Grotesque condensed for display, Figtree for text. Where a skill suggests something the direction forbids, the direction wins, except on accessibility.

## Stack

- Next.js 14 (App Router), TypeScript, Tailwind, Supabase (Postgres, auth, realtime), Vercel.
- This repo started as "Around" (a QR social layer for venues). Reuse what fits (Supabase setup, store adapter, deployment), replace the rest. Don't delete old code without asking the founder.
- Sign-in: Google only for the pilot (re-planned 30 Nov). The email-link path stays in the code behind the server flag `EMAIL_SIGNIN=on`, set only on the local stack and in CI; never in production. 18+. No SMS OTP (needs DLT); WhatsApp sign-in after incorporation.
- Joining order (re-planned 5 Dec): the member requests and answers the host's question (paid events: with their Instagram or LinkedIn) → the host approves, which holds a seat → the member pays the host's UPI the event's flat price and gives proof (the 12-digit UPI reference or a screenshot) → the host checks their own UPI app and confirms (= in), or releases the seat. Declining happens before any payment, so there are no refunds in this path. Free events: approve = in (or auto). No payment gateway and no Gmail reading in the pilot. The member's reference is a claim, not proof: only the host's confirmation lets anyone in.
- Notification emails go from hello@huco.space through Google Workspace SMTP, always via `notification_outbox`. The local mail catcher until 6 Dec. No WhatsApp messages in the pilot.
- Timeline: hosting, joining and paying work on production by 7 Dec; the link goes out 8 Dec; freeze 11 Dec, 6 pm. The sprint table is in `docs/harness.md`.
- Log every meaningful action to `analytics_events`; personas and matching will be built on this later.

## Safety and privacy (non-negotiable)

- Members never see each other's contact details (Instagram, LinkedIn, WhatsApp, phone). Only the host of an event a member has requested sees that member's Instagram and LinkedIn; a host may choose to show their own Instagram on their host profile (decided 5 Dec).
- Chat opens only after a mutual wave (P1).
- Block and report from day one. Hosts can remove members.
- Never commit secrets. `.env` stays local.

## Git

- One branch per sprint: `sprint/NN-<feature>`.
- Commit when the evaluator passes the sprint. Push only when the founder asks.
