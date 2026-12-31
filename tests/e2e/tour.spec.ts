import { expect, type Page, test } from "@playwright/test";
import { readOffering } from "../../src/adapters/unb/offering";
import { STEPS } from "../../src/app/tour/steps";
import { shortName } from "../../src/text/short-name";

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
  await page
    .getByRole("button", { name: "Tocar a grade", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Pausar", exact: true }),
  ).toBeVisible();
  await next.click();
  await page.getByRole("button", { name: "Começar com as minhas" }).click();
  await expect(
    page.getByRole("heading", { name: "Primeiro: o que você já cursou?" }),
  ).toBeVisible();
  await expect(page).not.toHaveURL(/d=/);
});

/** The four campuses, as the real offering has them: the invented sample has two. */
async function withEveryCampus(page: Page) {
  await page.route("**/data/term.json", async (route) => {
    const response = await route.fetch();
    const term = await response.json();
    const away = term.offering.courses
      .flatMap((course: { sections: { campus: string }[] }) => course.sections)
      .filter(({ campus }: { campus: string }) => campus !== "gama");
    away[0].campus = "ceilandia";
    away[1].campus = "planaltina";
    await route.fulfill({ response, json: term });
  });
}

for (const [width, height] of [
  [390, 844],
  [390, 664],
  [1440, 900],
]) {
  test(`the card covers nothing written about the campuses at ${width} x ${height}`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await withEveryCampus(page);
    await page.goto("/");
    await page.getByRole("button", { name: /Primeira vez aqui/ }).click();
    const next = page.getByRole("button", { name: "Próximo", exact: true });
    await next.click();
    await next.click();
    const framed = page.locator("[data-tour-on]");
    await expect(framed).toHaveAttribute("data-tour", "campus");
    const card = page.getByRole("region", { name: STEPS[2].title });
    // The panel comes in with a short movement: the places are read until they are at rest.
    const counts = framed.getByText(/turmas? de exemplo/);
    await expect(counts).toHaveCount(4);
    await expect(async () => {
      const area = await page.locator(".content").boundingBox();
      const foot = await card.boundingBox();
      const first = await framed.getByText("Gama").boundingBox();
      const last = await counts.last().boundingBox();
      expect(first!.y).toBeGreaterThanOrEqual(area!.y);
      expect(last!.y + last!.height).toBeLessThanOrEqual(foot!.y);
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
  // Every class of the card, and of the week that opens next, is at the only campus accepted.
  const { offering } = await (await page.request.get("/data/term.json")).json();
  const atDarcy = readOffering(offering).courses.flatMap(({ name, sections }) =>
    sections
      .filter(({ campus }) => campus === "darcy-ribeiro")
      .map(({ id }) => `${shortName(name)}, turma ${id}`),
  );
  const card = await page
    .getByRole("group", { name: /^Semana da grade/ })
    .getByRole("img")
    .evaluateAll((blocks) =>
      blocks.map((block) =>
        block.getAttribute("aria-label")!.replace(/, .*(?=, turma)/, ""),
      ),
    );
  expect(card.length).toBeGreaterThan(0);
  expect(card.filter((block) => !atDarcy.includes(block))).toEqual([]);
  await next.click();
  const places = page
    .getByRole("region", { name: "Grade aberta" })
    .getByRole("listitem")
    .filter({ hasText: /, sala / });
  await expect(places.first()).toBeVisible();
  await expect(
    places.filter({ hasNotText: "Darcy Ribeiro, sala" }),
  ).toHaveCount(0);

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
