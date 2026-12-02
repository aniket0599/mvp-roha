#!/bin/sh
# Writes .env.local for the local Supabase stack (`npx supabase start` first).
# The values are local development keys, not secrets, but .env.local stays git-ignored.
set -e
cd "$(dirname "$0")/.."
eval "$(npx supabase status -o env 2>/dev/null)"
{
  echo "NEXT_PUBLIC_SUPABASE_URL=$API_URL"
  echo "NEXT_PUBLIC_SUPABASE_ANON_KEY=$ANON_KEY"
  echo "SUPABASE_SERVICE_ROLE_KEY=$SERVICE_ROLE_KEY"
  # Local and CI only: Google cannot run here, so tests sign in by email link.
  echo "EMAIL_SIGNIN=on"
  echo "NEXT_PUBLIC_SITE_URL=http://localhost:3000"
  # Emails go to the local mail catcher (Mailpit) until production.
  echo "SMTP_HOST=127.0.0.1"
  echo "SMTP_PORT=54325"
  echo "EMAIL_FROM=huco <hello@huco.space>"
  echo "OUTBOX_SECRET=local-outbox-secret-not-for-production"
} > .env.local
echo "Wrote .env.local for $API_URL"
