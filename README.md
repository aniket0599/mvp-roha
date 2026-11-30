# huco

huco engineers serendipity: small, recurring communities where status comes from showing up.

Hosts run events for 15–40 people on huco instead of WhatsApp, Google Forms and UPI screenshots. Members find an event, pay the host by UPI, get in, and come back to the people they met. Standing (show-ups, streaks, Regular) is earned only from verified check-ins.

The pilot runs with 5–10 hosts in Gurgaon. The north-star metric is repeat connections: pairs who met at a huco event and attend an event together again within 30 days, per 100 attendees.

## Read first

| Doc | What it holds |
|---|---|
| [docs/spec.md](docs/spec.md) | The MVP: features, payment for the pilot, emails, flows, timeline |
| [docs/architecture.md](docs/architecture.md) | Data model, row-level security, key flows |
| [docs/design-direction.md](docs/design-direction.md) | "Invite", the visual direction every screen follows |
| [docs/harness.md](docs/harness.md) | How each sprint is planned, built and tested, and the sprint table |
| [docs/parking-lot.md](docs/parking-lot.md) | Ideas that wait until after the pilot |
| [CLAUDE.md](CLAUDE.md) | Working rules for Claude Code in this repo |

## Stack

Next.js 14 (App Router, TypeScript, Tailwind), Supabase (Postgres with row-level security, Auth, Storage), Vercel. Tests: pgTAP for the database, Playwright for the app.

## Run it locally

You need Node 20+ and Docker.

```bash
npm install
```

```bash
npx supabase start
```

```bash
npm run env:local
```

```bash
npm run dev
```

`npx supabase start` runs Postgres, Auth and a mail catcher in Docker and applies `supabase/migrations/` and `supabase/seed.sql`. `npm run env:local` writes `.env.local` (git-ignored) with the local keys. The app is at http://localhost:3000, Supabase Studio at http://127.0.0.1:54323, and the mail catcher at http://127.0.0.1:54324.

The seed has a test cast (hosts Hana and Omar; members Maya, Ravi, Tara, Sam, Ben, Cleo) at `<name>@huco.test`. See the top of `supabase/seed.sql`.

## Checks

| Command | What it runs |
|---|---|
| `npm run typecheck` | TypeScript |
| `npm run lint` | ESLint |
| `npm run test:db` | pgTAP tests in `supabase/tests/database/`: row-level security and database rules, as each test user |
| `npm run test:e2e` | Playwright: unit tests, plus smoke, sign-in and accessibility tests against the running app at 390×844 |
| `npm run build` | Production build |

CI (`.github/workflows/ci.yml`) runs all of these against a local Supabase on every push and pull request.

## Layout

```
src/app/(member)/   Events, Waves, You: the member app (sign-in required)
src/app/host/       Host app (profiles.is_host required; others go to /host/apply)
src/app/sign-in/    Sign-in
src/app/api/events/ Analytics sink (allow-listed event names)
src/lib/repos/      Data access: Supabase and in-memory versions
src/lib/supabase/   Session client (browser and server) and the server-only admin client
src/lib/design/     Invite tokens
supabase/           Migrations, seed, database tests, email templates
legacy/             Code from "Around", the project this repo started as (excluded from the build)
sprints/NN-*/       Each sprint's contract, QA report and fixes
```

## Environment

`.env.example` lists every variable. `.env.local` is never committed. The service-role key is server-only: never prefix it with `NEXT_PUBLIC_`.

## How we build

One feature per sprint, following Anthropic's planner / generator / evaluator pattern: a contract with testable criteria, agreed with the evaluator before any code; the build; then the evaluator tests the running app and writes `qa.md`. A sprint is done only when the evaluator passes it. Details in [docs/harness.md](docs/harness.md).
