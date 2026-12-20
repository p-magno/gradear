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
    theme_color: "#431029",
    background_color: "#e5d7dd",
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

test("after the very first visit the app opens offline and plans schedules", async ({
  page,
  context,
}) => {
  await page.goto("/");
  // No reload and no planning online: the worker file and the fonts must already be kept.
  await expect
    .poll(() =>
      page.evaluate(async () => {
        const [name] = (await caches.keys()).filter((n) =>
          n.startsWith("gradear-"),
        );
        const keys = name ? await (await caches.open(name)).keys() : [];
        const paths = keys.map((request) => new URL(request.url).pathname);
        return {
          controlled: !!navigator.serviceWorker.controller,
          worker: paths.some((path) => path.includes("turbopack-worker")),
          font: paths.some((path) => path.endsWith(".woff2")),
          data: paths.includes("/data/term.json"),
        };
      }),
    )
    .toEqual({ controlled: true, worker: true, font: true, data: true });
  await expect(page.getByText(/^Sem internet/)).toHaveCount(0);

  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByText(/^Sem internet: usando as turmas de \d{2}\/\d{2}\/\d{4}$/),
  ).toBeVisible();
  await page.getByRole("button", { name: "Buscar disciplinas" }).click();
  for (const code of ["FGA0157", "FGA0313"]) {
    await page.getByRole("searchbox").fill(code);
    await page.getByRole("button", { name: new RegExp(`^${code}`) }).click();
  }
  await expect(page.getByText(/^\d+ grades possíveis/)).toBeVisible();
  await page.getByRole("button", { name: "Grades", exact: true }).click();
  await expect(page.getByText(/^Sem internet/)).toBeInViewport({ ratio: 1 });
  await expect(
    page.getByRole("list", { name: "Melhores grades" }).getByRole("button"),
  ).not.toHaveCount(0);

  await context.setOffline(false);
  await expect(page.getByText(/^Sem internet/)).toHaveCount(0);
});
