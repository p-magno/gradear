import { expect, test } from "@playwright/test";

const COURSES = "FGA0146,FGA0108,FGA0157,FGA0313,FGA0073,FGA0071";

test("the kept weeks open from the deck and survive a reload", async ({
  page,
}) => {
  await page.goto(`/#d=${COURSES}&s=caminho`);
  const button = (name: RegExp | string) =>
    page.getByRole("button", { name, exact: typeof name === "string" });
  await button(/Começar/).click();
  await button(/Continuar/).click();
  await button(/Ver finalistas/).click();
  await button("Baralho").click();
  await button("Guardar").click();
  await expect(page.getByText(/^2 de \d+$/)).toBeVisible();
  await button("1 guardada").click();
  const dialog = page.getByRole("dialog", { name: "Semanas guardadas" });
  await expect(dialog.getByText("Guardada 1")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await page.reload();
  await button("1 guardada").click();
  await dialog.getByRole("button", { name: "Ficar com a guardada 1" }).click();
  await expect(page).toHaveURL(/s=pronta&a=/);
  await page.reload();
  await button("1 guardada").click();
  await dialog.getByRole("button", { name: "Tirar a guardada 1" }).click();
  await expect(dialog.getByText(/Nenhuma semana guardada/)).toBeVisible();
});
