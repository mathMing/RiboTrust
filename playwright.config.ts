import { defineConfig } from "@playwright/test";

const url = process.env.PREVIEW_URL || "http://127.0.0.1:3417";
export default defineConfig({
  testDir: "./tests",
  workers: 1,
  timeout: 75000,
  expect: { timeout: 15000 },
  use: {
    baseURL: url,
    viewport: { width: 1440, height: 900 },
    reducedMotion: "reduce",
    channel: process.env.BROWSER_CHANNEL || "chrome",
    launchOptions: {
      args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
    },
    screenshot: "only-on-failure",
  },
  webServer: process.env.PREVIEW_URL
    ? undefined
    : {
        command: "npm run start -- --port 3417",
        url,
        reuseExistingServer: false,
        timeout: 120000,
        env: {
          NEXT_TELEMETRY_DISABLED: "1",
          RIBOTRUST_DB_NAME: "playwright.sqlite",
        },
      },
});
