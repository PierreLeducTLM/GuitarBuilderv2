import { defineConfig } from "@playwright/test";
import base from "./playwright.config";

/**
 * guitar-3d-view review captures (task 7.2): run by hand, never in CI.
 * `pnpm --filter @gb/web look` saves the six preset views and the reflection check of
 * the Orchestra and Dreadnought defaults at 2× into `test-results/look/`, to compare
 * with `docs/design/guitar-3d-look/`.
 */
export default defineConfig({
  ...base,
  testDir: "./look",
  testMatch: "**/*.look.ts",
  retries: 0,
  reporter: [["list"]],
  timeout: 180_000,
  projects: [
    {
      name: "look",
      use: { viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2, colorScheme: "dark" },
    },
  ],
});
