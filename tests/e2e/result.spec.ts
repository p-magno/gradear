import { expect, test } from "@playwright/test";

test("the ready screen shows the record, the SIGAA codes and plan B", async ({
  page,
}) => {
  await page.goto("/#d=FGA0146,FGA0157,FGA0313&s=pronta");
  await expect(page.getByRole("heading", { name: "É esta" })).toBeVisible();
  await expect(page.getByText("de 100", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("list", { name: "Onda da semana" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Códigos do SIGAA" }),
  ).toBeVisible();
  await expect(page.getByText(/FGA0146 · Turma/)).toBeVisible();
  await page
    .getByRole("button", { name: /^Plano B para/ })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByRole("button", { name: "Fechar" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: "Montar o resto da grade" }).click();
  await expect(page).toHaveURL(/[#&]f=FGA/);
  await expect(page).toHaveURL(/s=grades/);
});

test("the ready screen opens again on the view picked last", async ({
  page,
}) => {
  await page.goto("/#d=FGA0146,FGA0157,FGA0313&s=pronta");
  // The menu has a "Semana" of its own.
  const week = page
    .getByRole("main")
    .getByRole("button", { name: "Semana", exact: true });
  await expect(page.getByText("de 100", { exact: true })).toBeVisible();
  await week.click();
  await expect(page.getByText("de 100", { exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "É esta" })).toBeVisible();
  await expect(page.getByText("de 100", { exact: true })).toHaveCount(0);
});

test("the keyboard focus stands out on the accent buttons", async ({
  page,
}) => {
  await page.goto("/#d=FGA0146,FGA0157&s=pronta");
  const button = page.getByRole("button", { name: /^Copiar os/ });
  await button.focus();
  await page.keyboard.press("Shift+Tab");
  await page.keyboard.press("Tab");
  await expect(button).toBeFocused();
  const [style, ring, fill] = await button.evaluate((element) => {
    const css = getComputedStyle(element);
    return [css.outlineStyle, css.outlineColor, css.backgroundColor];
  });
  expect(style).toBe("solid");
  expect(ring).not.toBe(fill);
});
