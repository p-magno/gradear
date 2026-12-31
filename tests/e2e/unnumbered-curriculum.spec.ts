import { expect, test } from "@playwright/test";

// An invented degree, in the format the data has for one without the number of SIGAA (ADR 0066).
const course = (code: string, name: string, suggestedTerm: number) => ({
  code,
  name,
  hours: 60,
  suggestedTerm,
  mandatory: true,
  prerequisites: [],
  equivalents: [],
});
const version = (term: string) => ({
  degree: "DIREITO INVENTADO",
  code: `nf-direito-inventado-bacharelado-${term}`,
  effectiveFrom: term,
  confidence: "unconfirmed",
  courses: [
    course("TST0001", "INTRODUÇÃO INVENTADA", 1),
    course("TST0002", "CONTINUAÇÃO INVENTADA", 2),
  ],
});

test.use({ serviceWorkers: "block" });

test("a degree without the number of SIGAA is picked, warned about and kept in the link", async ({
  page,
}) => {
  await page.route("**/data/curricula.json", (route) =>
    route.fulfill({
      json: { curricula: [version("2017.2"), version("2019.2")] },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Marcar à mão" }).click();
  await page
    .getByLabel("Curso", { exact: true })
    .selectOption("Direito Inventado");
  const versions = page.getByLabel("Matriz", { exact: true });
  await expect(versions.locator("option")).toHaveText([
    "2019.2 bacharelado",
    "2017.2 bacharelado",
  ]);
  await expect(page.getByText(/^Currículo não confirmado/)).toBeVisible();
  await versions.selectOption("2017.2 bacharelado");
  await expect(page).toHaveURL(/m=direito-inventado-bacharelado-2017\.2/);

  await page.reload();
  await expect(versions.locator("option:checked")).toHaveText(
    "2017.2 bacharelado",
  );
  await page.getByRole("button", { name: /^Continuar/ }).click();
  await expect(
    page.getByText("Direito Inventado (2017.2 bacharelado)"),
  ).toBeVisible();
  expect(await page.content()).not.toContain("nf-");
});
