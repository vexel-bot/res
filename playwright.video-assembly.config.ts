import { randomUUID } from "node:crypto";
import { defineConfig } from "@playwright/test";

const run = randomUUID().slice(0, 12);
const data = process.env.CLICKO_STUDIO_VERIFICATION_DATA || `.codex-runtime/clicko-dev-video-qa-${run}`;
const url = "http://127.0.0.1:3066";
process.env.CLICKO_STUDIO_VERIFICATION_DATA = data;

export default defineConfig({
  testDir: "./tests/video-assembly",
  timeout: 120_000,
  outputDir: "./test-results/video-assembly",
  use: {
    baseURL: url,
    browserName: "chromium",
    channel: process.env.CLICKO_VERIFY_BROWSER_CHANNEL || undefined,
    screenshot: "only-on-failure",
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node scripts/dev-local.mjs",
    url: `${url}/api/ready`,
    timeout: 180_000,
    reuseExistingServer: false,
    stdout: "ignore",
    env: {
      PORT: "3066",
      CLICKO_LOCAL_STUDIO_PORT: "8066",
      CLICKO_LOCAL_DATA_DIR: data,
      CLICKO_DEV_MODE: "true",
      CLICKO_LOCAL_REQUIRE_LOGIN: "false",
      CLICKO_DIRECTION_WORKSPACE_ID: "",
      ANTHROPIC_API_KEY: "",
      STUDIO_LEGACY_CRAFT_ENABLED: "false",
      DISABLE_HMR: "true",
    },
  },
});
