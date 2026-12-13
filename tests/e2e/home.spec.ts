import { expect, test } from "@playwright/test";

test("home shows the product name in Portuguese", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Gradear");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gradear");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
});
