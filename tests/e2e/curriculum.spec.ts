import { expect, test } from "@playwright/test";

test("chooses the degree, marks the first level and reaches the schedules", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Escolher meu curso/ }).click();
  await page
    .getByLabel("Curso", { exact: true })
    .selectOption("Engenharia de Software");
  await expect(page).toHaveURL(/m=6360-2/);
  await page.getByRole("button", { name: "Marcar o 1º nível inteiro" }).click();

  const left = page.getByRole("region", { name: "Obrigatórias que faltam" });
  await expect(left.getByText("2º nível")).toBeVisible();
  await expect(left.getByText("1º nível")).toHaveCount(0);
  await expect(left.getByText(/Sem turma em 2027\.1/).first()).toBeVisible();
  await left.getByRole("button", { name: "Escolher Cálculo 2" }).click();
  await left
    .getByRole("button", { name: "Escolher Estruturas de Dados 1" })
    .click();
  await page.getByRole("button", { name: /Ver as grades/ }).click();

  await expect(page).toHaveURL(/s=grades/);
  await expect(
    page.getByRole("list", { name: "Melhores grades" }),
  ).toBeVisible();
});

test("publishes the curricula in a file of their own and keeps term.json without them", async ({
  page,
}) => {
  const response = await page.request.get("/data/curricula.json");
  expect(response.ok()).toBe(true);
  const { curricula } = await response.json();
  expect(curricula.length).toBeGreaterThanOrEqual(3);
  const term = await (await page.request.get("/data/term.json")).text();
  expect(term).not.toContain("6360/2");
});
