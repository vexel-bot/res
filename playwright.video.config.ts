import { defineConfig } from '@playwright/test';

// The suite creates an actual local document. Run it only against the isolated QA profile.
export default defineConfig({
  testDir: './tests/video',
  workers: 1,
  timeout: 90_000,
  outputDir: '.codex-runtime/video-professional-browser-results',
  use: { baseURL: 'http://127.0.0.1:3028', channel: 'chrome', headless: true, viewport: { width: 1440, height: 900 },
    actionTimeout: 10_000, screenshot: 'only-on-failure' },
});
