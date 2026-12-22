import { expect, test } from "@playwright/test";

test("someone new goes through the site and starts with an empty list", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Primeira vez aqui/ }).click();
  const next = page.getByRole("button", { name: "Próximo", exact: true });
  for (let i = 1; i < 4; i++) await next.click();
  // The fourth step opens on the deck itself.
  await expect(page.getByLabel("Baralho de semanas")).toBeVisible();
  await expect(
    page.getByRole("region", { name: "O que dizem dos docentes" }),
  ).toBeVisible();
  await next.click();
  await expect(page.getByText("5 de 6")).toBeVisible();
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
