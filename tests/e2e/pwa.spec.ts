import { expect, test } from "@playwright/test";

test("the manifest and its icons make the app installable", async ({
  request,
}) => {
  const manifest = await (await request.get("/manifest.webmanifest")).json();
  expect(manifest).toMatchObject({
    name: "Gradear",
    start_url: "/",
    display: "standalone",
    lang: "pt-BR",
    theme_color: "#1f6feb",
    background_color: "#f6f5f1",
  });
  const sizes = manifest.icons.map(
    (icon: { sizes: string; purpose?: string }) =>
      `${icon.sizes}:${icon.purpose ?? "any"}`,
  );
  expect(sizes).toEqual(
    expect.arrayContaining(["192x192:any", "512x512:any", "512x512:maskable"]),
  );
  for (const icon of manifest.icons) {
    const response = await request.get(icon.src);
    expect(response.headers()["content-type"]).toBe("image/png");
  }
});

test("the service worker is never cached by the browser", async ({
  request,
}) => {
  const response = await request.get("/sw.js");
  expect(response.headers()["content-type"]).toContain(
    "application/javascript",
  );
  expect(response.headers()["cache-control"]).toContain("no-cache");
});

test("after one visit the app opens offline with the last term data", async ({
  page,
  context,
}) => {
  await page.goto("/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  // Reload once so that every file, the planner worker included, passes through the worker.
  await page.reload();
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  await page.getByRole("searchbox").fill("FGA0146");
  await page.getByRole("button", { name: /^FGA0146/ }).click();
  await expect(page.getByText(/^\d+ grades? possíve/)).toBeVisible();
  await expect(page.getByText(/^Sem internet/)).toHaveCount(0);

  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByText(/^Sem internet: usando as turmas de \d{2}\/\d{2}\/\d{4}$/),
  ).toBeVisible();
  for (const code of ["FGA0157", "FGA0313"]) {
    await page.getByRole("searchbox").fill(code);
    await page.getByRole("button", { name: new RegExp(`^${code}`) }).click();
  }
  await expect(page.getByText(/^\d+ grades possíveis/)).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Melhores grades" }).getByRole("button"),
  ).not.toHaveCount(0);

  await context.setOffline(false);
  await expect(page.getByText(/^Sem internet/)).toHaveCount(0);
});
