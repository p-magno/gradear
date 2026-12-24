import { expect, test } from "@playwright/test";

test("marks the first semester as passed, and chooses what to take on another screen", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Marcar à mão" }).click();
  await page
    .getByLabel("Curso", { exact: true })
    .selectOption("Engenharia de Software");
  await expect(page).toHaveURL(/m=6360-2/);
  await page
    .getByRole("button", { name: "Marcar o 1º semestre inteiro" })
    .click();
  await page.getByRole("button", { name: /^Continuar/ }).click();

  const left = page.getByRole("region", { name: "Falta no seu curso" });
  await expect(left.getByText("2º semestre")).toBeVisible();
  await expect(left.getByText("1º semestre")).toHaveCount(0);
  // The final project opens no section: it is told apart, never as one that is missing.
  await expect(left.getByText(/Sem turma em/)).toHaveCount(0);
  await left.getByText(/Fora da grade de horários/).click();
  await expect(left.getByText(/Trabalho de Conclusão/i)).toBeVisible();
  await left.getByRole("button", { name: "Quero pegar Cálculo 2" }).click();
  await left
    .getByRole("button", { name: "Quero pegar Estruturas de Dados 1" })
    .click();
  await page.getByRole("button", { name: "Achar minha grade" }).click();
  await page.getByRole("button", { name: /^Pular este passo/ }).click();
  await expect(page).toHaveURL(/s=caminho/);
  await expect(page.getByText(/grades? sem choque/)).toBeVisible();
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
