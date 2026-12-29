import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { devices, expect, test, webkit } from "@playwright/test";

test("the search still works when WebKit reopens with the cached worker", async ({
  baseURL,
}) => {
  test.skip(!existsSync(webkit.executablePath()), "needs Playwright WebKit");
  const profile = mkdtempSync(join(tmpdir(), "gradear-iphone-"));
  try {
    // A reload can reuse the script in memory and bypass the service worker.
    for (const visit of [1, 2]) {
      const browser = await webkit.launchPersistentContext(profile, {
        ...devices["iPhone 15"],
        baseURL,
      });
      try {
        const page = await browser.newPage();
        await page.goto("/#d=FGA0146,MAT0026&c=gama&s=disciplinas");
        if (visit === 2) {
          expect(
            await page.evaluate(() => !!navigator.serviceWorker.controller),
          ).toBe(true);
        }
        await expect(
          page.getByText(/grades? possíve|A busca falhou/).first(),
        ).toHaveText(/grades? possíve/);
        await page.waitForFunction(
          async () =>
            !!navigator.serviceWorker.controller &&
            !!(await caches.match("/sw-warmed")),
        );
      } finally {
        await browser.close();
      }
    }
  } finally {
    rmSync(profile, { recursive: true, force: true });
  }
});
