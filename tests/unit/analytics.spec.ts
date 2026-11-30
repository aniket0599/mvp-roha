import { expect, test } from "@playwright/test";
import { parseAnalyticsBody } from "@/lib/analytics/events";
import { recordFromBody } from "@/lib/analytics/record";
import { memoryAnalyticsRepo } from "@/lib/repos/analytics";

const MAYA = "00000000-0000-0000-0000-000000000003";

test("accepts a known event with small string props", () => {
  expect(parseAnalyticsBody(JSON.stringify({ name: "tab_switched", props: { tab: "waves" } }))).toEqual({
    name: "tab_switched",
    props: { tab: "waves" },
  });
});

test("rejects unknown names, bad JSON, nested or oversized bodies", () => {
  expect(parseAnalyticsBody(JSON.stringify({ name: "drop_table" }))).toBeNull();
  expect(parseAnalyticsBody("{not json")).toBeNull();
  expect(parseAnalyticsBody(JSON.stringify({ name: "page_viewed", props: { a: { b: 1 } } }))).toBeNull();
  expect(parseAnalyticsBody(JSON.stringify({ name: "page_viewed", props: { path: "x".repeat(3000) } }))).toBeNull();
  expect(parseAnalyticsBody("")).toBeNull();
});

test("signed out: a forged user id in the body is stored as null", async () => {
  const repo = memoryAnalyticsRepo();
  const result = await recordFromBody(JSON.stringify({ name: "page_viewed", user_id: MAYA, userId: MAYA }), {
    userId: null,
    repo,
  });
  expect(result.status).toBe(202);
  expect(repo.rows).toEqual([{ name: "page_viewed", props: {}, userId: null }]);
});

test("signed in: the server's user id wins over the body", async () => {
  const repo = memoryAnalyticsRepo();
  await recordFromBody(JSON.stringify({ name: "page_viewed", userId: "someone-else" }), { userId: MAYA, repo });
  expect(repo.rows[0].userId).toBe(MAYA);
});

test("a bad body writes nothing", async () => {
  const repo = memoryAnalyticsRepo();
  expect((await recordFromBody("nope", { userId: null, repo })).status).toBe(400);
  expect(repo.rows).toHaveLength(0);
});

test("the database allow-list matches ANALYTICS_EVENTS", async () => {
  const { readFileSync, readdirSync } = await import("node:fs");
  const { ANALYTICS_EVENTS } = await import("@/lib/analytics/events");
  const sql = readdirSync("supabase/migrations")
    .sort()
    .map((f) => readFileSync(`supabase/migrations/${f}`, "utf8"))
    .join("\n");
  // The last migration to set the list wins (files sort by timestamp).
  const lists = [...sql.matchAll(/check \(name in \(([^)]*)\)\)/g)];
  const block = lists.at(-1)?.[1] ?? "";
  const names = [...block.matchAll(/'([a-z_]+)'/g)].map((m) => m[1]);
  expect(names.sort()).toEqual([...ANALYTICS_EVENTS].sort());
});
