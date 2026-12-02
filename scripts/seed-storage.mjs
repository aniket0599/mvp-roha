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

// E3: a real cover and two photos, so posters with photos are tested (sprint 02).
const E3 = "e0000000-0000-0000-0000-000000000003";
const e3Files = ["e3-cover.jpg", "e3-photo-1.jpg", "e3-photo-2.jpg"];
for (const file of e3Files) {
  const { error } = await admin.storage
    .from("event-photos")
    .upload(`${E3}/${file}`, readFileSync(`supabase/seed-assets/${file}`), { contentType: "image/jpeg", upsert: true });
  if (error) throw error;
}
const { error: e3Error } = await admin
  .from("events")
  .update({ cover_path: `${E3}/e3-cover.jpg`, photo_paths: [`${E3}/e3-photo-1.jpg`, `${E3}/e3-photo-2.jpg`] })
  .eq("id", E3);
if (e3Error) throw e3Error;
console.log("Seeded event-photos for E3");

// E9: Ravi's payment proof is a screenshot (sprint 03).
const RAVI = "00000000-0000-0000-0000-000000000004";
const E9 = "e0000000-0000-0000-0000-000000000009";
const proof = `${E9}/${RAVI}/seed-proof.jpg`;
const { error: proofError } = await admin.storage
  .from("payment-proofs")
  .upload(proof, readFileSync("supabase/seed-assets/proof.jpg"), { contentType: "image/jpeg", upsert: true });
if (proofError) throw proofError;
const { error: payError } = await admin
  .from("payments")
  .update({ screenshot_path: proof })
  .eq("request_id", "a0000000-0000-0000-0000-000000000094");
if (payError) throw payError;
console.log("Seeded payment-proofs for Ravi on E9");

