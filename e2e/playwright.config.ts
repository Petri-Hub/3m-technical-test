import { defineConfig, devices } from "@playwright/test"

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  forbidOnly: isCi(),
  retries: isCi() ? 1 : 0,
  workers: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: getBaseUrl(),
    trace: "on-first-retry",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"] },
    },
  ],
})

function getBaseUrl(): string {
  return process.env.E2E_BASE_URL ?? "http://localhost:5173"
}

function isCi(): boolean {
  return process.env.CI === "true"
}
