import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "tests/browser",
  timeout: 20000,
  use: {
    baseURL: process.env.CHRONOS_URL || "http://127.0.0.1:4173",
    launchOptions: process.env.CHRONOS_CHROMIUM
      ? { executablePath: process.env.CHRONOS_CHROMIUM }
      : {},
  },
  webServer:
    process.env.CHRONOS_URL || process.env.CHRONOS_FILE
      ? undefined
      : {
          command:
            "python3 -m http.server 4173 --bind 127.0.0.1 --directory dist",
          url: "http://127.0.0.1:4173",
          reuseExistingServer: !process.env.CI,
        },
});
