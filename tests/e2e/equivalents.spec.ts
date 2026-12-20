import { expect, test } from "@playwright/test";

// In the invented sample, CIC0094 (Darcy Ribeiro) counts for both FGA0073 and FGA0071.
const WANTED = "FGA0073,FGA0071";

test("accepts an equivalent that counts for two courses and sees the schedule with it", async ({
  page,
}) => {
  await page.goto(`/#d=${WANTED}&s=equivalentes`);
  await expect(
    page.getByText("Circuitos Digitais · CIC0094 · Darcy Ribeiro · 3 turmas"),
  ).toBeVisible();
  await expect(page.getByText(/90 minutos por deslocamento/)).toBeVisible();
  await page.getByRole("button", { name: /^Aceitar Circuitos/ }).click();
  await expect(page).toHaveURL(/q=CIC0094/);
  await expect(
    page.getByRole("button", { name: /^Tirar Circuitos/ }),
  ).toBeVisible();

  await page
    .getByRole("button", { name: "Grades", exact: true })
    .first()
    .click();
  const list = page.getByRole("list", { name: "Melhores grades" });
  await expect(
    list.getByText(/Circuitos Digitais no lugar de/).first(),
  ).toBeVisible();
  await list.getByRole("button", { name: /Grade #01/ }).click();
  await expect(page.getByText("CIC0094 T01").first()).toBeVisible();
});

test("the guided path ends on a schedule that has the alternative", async ({
  page,
}) => {
  await page.goto(`/#d=${WANTED}&q=CIC0094&c=gama.darcy-ribeiro&s=caminho`);
  await page.getByRole("button", { name: /Começar/ }).click();
  await page.getByRole("button", { name: /Continuar/ }).click();
  await page.getByRole("button", { name: /Ver finalistas/ }).click();
  await page.getByRole("button", { name: /Ficar com a melhor/ }).click();
  await expect(page).toHaveURL(/s=pronta&a=/);
  await expect(page.getByText("Circuitos Digitais").first()).toBeVisible();
});
