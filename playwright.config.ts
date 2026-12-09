import { tmpdir } from "node:os";
import { join } from "node:path";

import { defineConfig } from "@playwright/test";

// The end-to-end tests run their own copy of the app on ports of their own, with a fresh database.
const FRONTEND_PORT = 5181;
const BACKEND_PORT = 8781;
process.env.SUPPORT_E2E_DB ??= join(tmpdir(), `accountable-support-e2e-${Date.now()}.db`);

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: `http://localhost:${FRONTEND_PORT}`,
    channel: "chrome",
    trace: "off",
  },
  webServer: [
    {
      command: `uv run uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port ${BACKEND_PORT}`,
      url: `http://127.0.0.1:${BACKEND_PORT}/api/health`,
      env: { SUPPORT_DB_PATH: process.env.SUPPORT_E2E_DB },
      reuseExistingServer: false,
      timeout: 60_000,
    },
    {
      command: "npm run dev -w frontend",
      url: `http://localhost:${FRONTEND_PORT}`,
      env: { SUPPORT_BACKEND_PORT: String(BACKEND_PORT), SUPPORT_FRONTEND_PORT: String(FRONTEND_PORT) },
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
