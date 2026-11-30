// Uploads seed photos after `npx supabase db reset` (seed.sql can't upload files).
// Local stack only: refuses to run against anything but 127.0.0.1 / localhost.
import { readFileSync } from "node:fs";
import { createClient } from "@supabase/supabase-js";

process.loadEnvFile(".env.local");
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url ?? "")) {
  console.error("seed:storage only runs against the local stack");
  process.exit(1);
}
const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });

const MAYA = "00000000-0000-0000-0000-000000000003";
const path = `${MAYA}/seed-maya.jpg`;
const { error: uploadError } = await admin.storage
  .from("avatars")
  .upload(path, readFileSync("supabase/seed-assets/maya.jpg"), { contentType: "image/jpeg", upsert: true });
if (uploadError) throw uploadError;
const { error: updateError } = await admin.from("profiles").update({ photo_path: path }).eq("user_id", MAYA);
if (updateError) throw updateError;
console.log(`Seeded avatars/${path}`);
