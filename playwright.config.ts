import { existsSync } from "node:fs";
import { defineConfig, devices } from "@playwright/test";

// Tests that set up data read the local stack's keys (written by `npm run env:local`).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

// e2e runs against the local Supabase stack (`npx supabase start`); no secrets or hosted project.
const CI = Boolean(process.env.CI);

export default defineConfig({
  timeout: 60_000,
  retries: CI ? 1 : 0,
  reporter: CI ? [["list"], ["html", { open: "never" }]] : "list",
  use: { baseURL: "http://localhost:3000", trace: "retain-on-failure" },
  projects: [
    { name: "unit", testDir: "tests/unit" },
    {
      name: "e2e",
      testDir: "tests/e2e",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true },
    },
  ],
  webServer: {
    command: CI ? "npm run start" : "npm run dev",
    url: "http://localhost:3000/sign-in",
    reuseExistingServer: !CI,
    timeout: 120_000,
  },
});
