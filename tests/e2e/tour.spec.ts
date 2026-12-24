import { expect, test } from "@playwright/test";

test("someone new goes through the site and starts with an empty list", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Primeira vez aqui/ }).click();
  const next = page.getByRole("button", { name: "Próximo", exact: true });
  for (let i = 1; i < 5; i++) await next.click();
  // The fifth step opens on the deck itself.
  await expect(page.getByLabel("Baralho de semanas")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "O que dizem dos docentes" }),
  ).toBeVisible();
  await next.click();
  await expect(page.getByText("6 de 7")).toBeVisible();
  // The screen behind the card works: the record opens and plays.
  await page.getByRole("button", { name: "Disco", exact: true }).click();
  await page.getByRole("button", { name: "Tocar a grade" }).click();
  await expect(page.getByRole("button", { name: "Pausar" })).toBeVisible();
  await next.click();
  await page.getByRole("button", { name: "Começar com as minhas" }).click();
  await expect(
    page.getByRole("heading", { name: "Primeiro: o que você já cursou?" }),
  ).toBeVisible();
  await expect(page).not.toHaveURL(/d=/);
});

for (const [width, height] of [
  [390, 844],
  [390, 664],
  [1440, 900],
]) {
  test(`the campuses are framed and not under the card on a screen of ${width} x ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await page.getByRole("button", { name: /Primeira vez aqui/ }).click();
    const next = page.getByRole("button", { name: "Próximo", exact: true });
    await next.click();
    await next.click();
    const framed = page.locator("[data-tour-on]");
    await expect(framed).toHaveAttribute("data-tour", "campus");
    const card = page.getByRole("region", {
      name: "Decida onde aceita estudar",
    });
    // Smooth or not, the scroll has ended when every campus is between the header and the card.
    await expect(async () => {
      const area = await page.locator(".content").boundingBox();
      const foot = await card.boundingBox();
      for (const campus of await framed.getByRole("button").all()) {
        const box = await campus.boundingBox();
        expect(box!.y).toBeGreaterThanOrEqual(area!.y);
        expect(box!.y + box!.height).toBeLessThanOrEqual(foot!.y);
      }
    }).toPass({ timeout: 5_000 });
  });
}

test("who leaves the campus of the example still gets a deck, and an equivalent is shown where the tour says", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Primeira vez aqui/ }).click();
  const next = page.getByRole("button", { name: "Próximo", exact: true });
  await next.click();
  await next.click();
  const framed = page.locator("[data-tour-on]");
  await framed.getByRole("button", { name: /Darcy Ribeiro/ }).click();
  await framed.getByRole("button", { name: /Gama/ }).click();
  await next.click();
  await next.click();
  await expect(page.getByLabel("Baralho de semanas")).toBeVisible();

  // In the invented sample, CIC0094 (Darcy Ribeiro) counts for FGA0073 (Gama).
  await page.goto("/#d=FGA0073&s=disciplinas");
  await expect(
    page.getByText("Também dá no Darcy: Circuitos Digitais, 3 turmas"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ver equivalências" }).click();
  await expect(
    page.getByRole("button", { name: /^Aceitar Circuitos/ }),
  ).toBeVisible();
});
