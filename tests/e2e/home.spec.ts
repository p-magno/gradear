import { expect, test } from "@playwright/test";

test("home shows the product name in Portuguese", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("Gradear");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gradear");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
});

test("a student picks courses and gets ranked schedules from the real worker", async ({
  page,
}) => {
  await page.goto("/");
  for (const code of ["FGA0146", "FGA0157", "FGA0313"]) {
    await page.getByRole("searchbox").fill(code);
    await page.getByRole("button", { name: new RegExp(`^${code}`) }).click();
  }
  await expect(page.getByText(/^\d+ grades possíveis/)).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Melhores grades" }).getByRole("button"),
  ).not.toHaveCount(0);
  await expect(page.getByText(/De onde vem a nota \d+/)).toBeVisible();
});

test("nothing is wider than a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  await page.getByRole("searchbox").fill("prob");
  await page.getByRole("button", { name: /^FGA0157/ }).click();
  await expect(page.getByText(/grades possíveis/)).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the open schedule goes to a calendar file and to a picture", async ({
  page,
}) => {
  await page.goto("/#d=FGA0146,FGA0157");
  const calendar = page.waitForEvent("download");
  await page.getByRole("button", { name: /calendário/ }).click();
  expect((await calendar).suggestedFilename()).toBe("gradear-2027.1.ics");
  const picture = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar imagem" }).click();
  const path = await (await picture).path();
  const { readFileSync } = await import("node:fs");
  expect(readFileSync(path).subarray(1, 4).toString()).toBe("PNG");
});
