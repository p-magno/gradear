import { expect, test } from "@playwright/test";

const COURSES = "FGA0146,FGA0108,FGA0157,FGA0313,FGA0073,FGA0071";

test("the guided path narrows the schedules in three questions and ends at the chosen one", async ({
  page,
}) => {
  await page.goto(`/#d=${COURSES}&s=caminho`);
  await expect(page.getByText(/Há \d+ grades sem choque/)).toBeVisible();
  await page.getByRole("button", { name: /Começar/ }).click();
  await expect(page.getByText("ficariam").first()).toBeVisible();
  await page.getByRole("button", { name: /Sábado livre/ }).click();
  await page.getByRole("button", { name: /Continuar/ }).click();
  await page.getByRole("button", { name: /Ver finalistas/ }).click();
  await expect(page.getByText("Pergunta 3 de 3")).toBeVisible();
  await page
    .getByRole("button", { name: /^Escolher [A-D],/ })
    .first()
    .click();
  await page.reload();
  await expect(page.getByText("Pergunta 3 de 3")).toBeVisible();
  await page.getByRole("button", { name: /Ficar com a melhor/ }).click();
  await expect(page).toHaveURL(/s=pronta&a=/);
});

test("the path is not wider than a phone, in the deck as well", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/#d=${COURSES}&s=caminho`);
  await page.getByRole("button", { name: /Começar/ }).click();
  await page.getByRole("button", { name: /Continuar/ }).click();
  await page.getByRole("button", { name: /Ver finalistas/ }).click();
  await page.getByRole("button", { name: "Baralho" }).click();
  await expect(page.getByText(/^1 de \d+$/)).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});
