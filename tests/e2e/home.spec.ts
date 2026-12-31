import { expect, test } from "@playwright/test";

test("home shows the product name in Portuguese", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(
    "Gradear · A grade da UnB do jeito que você precisa",
  );
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Gradear");
  await expect(page.locator("html")).toHaveAttribute("lang", "pt-BR");
});

test("a student picks courses and gets ranked schedules from the real worker", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: /^Pular/ }).click();
  for (const code of ["FGA0146", "FGA0157", "FGA0313"]) {
    await page.getByRole("searchbox").fill(code);
    await page.getByRole("button", { name: new RegExp(`^${code}`) }).click();
  }
  await expect(page.getByText(/^\d+ grades possíveis/)).toBeVisible();
  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("button", { name: "Grades", exact: true })
    .click();
  await expect(
    page.getByRole("list", { name: "Melhores grades" }).getByRole("button"),
  ).not.toHaveCount(0);
  await page.getByRole("button", { name: /De onde vem a nota/ }).click();
  await expect(page.getByText(/De onde vem a nota \d+/)).toBeVisible();
});

test("nothing is wider than a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/#s=disciplinas");
  await page.getByRole("searchbox").fill("prob");
  await page.getByRole("button", { name: /^FGA0157/ }).click();
  await expect(page.getByText(/grades possíveis/)).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - window.innerWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test("the open schedule goes to a calendar file and to a picture", async ({
  page,
}) => {
  await page.goto("/#d=FGA0146,FGA0157&s=semana");
  const calendar = page.waitForEvent("download");
  await page.getByRole("button", { name: /calendário/ }).click();
  expect((await calendar).suggestedFilename()).toBe("gradear-2027.1.ics");
  const picture = page.waitForEvent("download");
  await page.getByRole("button", { name: "Baixar imagem" }).click();
  await page.getByRole("radio", { name: "Em pé", exact: true }).check();
  await page.getByRole("button", { name: "Baixar esta imagem" }).click();
  const path = await (await picture).path();
  const { readFileSync } = await import("node:fs");
  const file = readFileSync(path);
  expect(file.subarray(1, 4).toString()).toBe("PNG");
  expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1080, 1920]);
});

test("the phone keeps the score in the header and explains it on demand", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const address = "/#d=FGA0146,FGA0108,FGA0157,FGA0313,FGA0073,FGA0071~";
  await page.goto(address);
  const tabs = page.getByRole("navigation", { name: "Principal" });
  const score = page.getByRole("button", { name: /De onde vem a nota/ });
  await expect(score).toBeInViewport({ ratio: 1 });
  await expect(tabs).toBeInViewport({ ratio: 1 });
  await tabs.getByRole("button", { name: "Pesos" }).click();
  await expect(score).toBeInViewport({ ratio: 1 });
  await expect(tabs.getByRole("button", { name: "Pesos" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await score.click();
  const sheet = page.getByRole("dialog");
  await expect(sheet.getByText(/De onde vem a nota/)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(score).toBeFocused();
  await score.click();
  await sheet.getByRole("button", { name: "Fechar" }).click();
  await expect(sheet).toBeHidden();
  await expect(page).toHaveURL(address + "&c=gama&s=prioridades");
});

test("the number keys change the screen and the arrows walk the schedules", async ({
  page,
}) => {
  await page.goto("/#d=FGA0157&s=semana");
  const nav = page.getByRole("navigation", { name: "Principal" });
  await expect(
    page.getByRole("region", { name: "Grade aberta" }),
  ).toBeVisible();
  await page.keyboard.press("2");
  await expect(nav.getByRole("button", { name: "Grades" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await page.keyboard.press("3");
  await expect(page.getByText(/^Grade #01 ·/)).toBeVisible();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByText(/^Grade #02 ·/)).toBeVisible();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByText(/^Grade #01 ·/)).toBeVisible();
});

test("the theme button flips the window and the choice survives a reload", async ({
  page,
}) => {
  await page.goto("/");
  const html = page.locator("html");
  await page.getByRole("button", { name: "Usar tema escuro" }).first().click();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(html).toHaveAttribute("data-scene", "night");
  await page.reload();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Usar tema claro" }).first().click();
  await expect(html).toHaveAttribute("data-theme", "light");
});

test("reloading restores the open panel and the chosen schedule", async ({
  page,
}) => {
  await page.goto("/#d=FGA0157");
  await page.getByRole("button", { name: "Grades", exact: true }).click();
  await page.reload();
  const list = page.getByRole("list", { name: "Melhores grades" });
  await expect(list).toBeVisible();
  await list.getByRole("button").nth(1).click();
  await page.reload();
  await expect(page.getByText(/^Grade #02 ·/)).toBeVisible();
  await page.goto("/#d=FGA0157&s=comparar");
  await expect(
    page.getByRole("main", { name: "Comparar grades" }),
  ).toBeVisible();
});

test("mobile keyboard order follows the header, content and tabs", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#s=disciplinas");
  const search = page.getByRole("searchbox");
  await expect(search).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Abrir o menu" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Som do site" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("button", { name: "Usar tema escuro" }).first(),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("main").getByRole("button", { name: "1 Já cursei" }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(
    page.getByRole("main").getByRole("button", { name: /Campus/ }),
  ).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(search).toBeFocused();
  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("button", { name: "Pesos" })
    .click();
  await expect(page.getByRole("heading", { level: 2 })).toBeFocused();
});

test("the student accepts another campus and the address carries it", async ({
  page,
}) => {
  await page.goto("/#s=campus");
  await expect(page.getByRole("button", { name: /Gama/ })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await page.getByRole("button", { name: /Darcy Ribeiro/ }).click();
  await expect(page).toHaveURL(/c=gama\.darcy-ribeiro/);
  await page.reload();
  await expect(
    page.getByRole("button", { name: /Darcy Ribeiro/ }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("with data of Gama only the screen has no campus control", async ({
  page,
}) => {
  await page.route("**/data/term.json", async (route) => {
    const response = await route.fetch();
    const text = (await response.text()).replaceAll(
      '"campus":"darcy-ribeiro"',
      '"campus":"gama"',
    );
    await route.fulfill({ response, body: text });
  });
  await page.goto("/#s=disciplinas");
  await page.getByRole("searchbox").fill("prob");
  await page.getByRole("button", { name: /^FGA0157/ }).click();
  await expect(page.getByText(/grades possíveis/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Campus" })).toHaveCount(0);
});

test("in a few touches: from the first screen to the codes of SIGAA", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Primeiro: o que você já cursou?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: /^Pular/ }).click();
  for (const code of ["FGA0146", "FGA0157", "FGA0313"]) {
    await page.getByRole("searchbox").fill(code);
    await page.getByRole("button", { name: new RegExp(`^${code}`) }).click();
  }
  await page.getByRole("button", { name: "Achar minha grade" }).click();
  await page.getByRole("button", { name: /^Pular este passo/ }).click();
  await page.getByRole("button", { name: /Começar/ }).click();
  await expect(
    page.getByRole("heading", { name: /não pode faltar/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: /Continuar/ }).click();
  await page.getByRole("button", { name: /Ver finalistas/ }).click();
  await page.getByRole("button", { name: "Por horário" }).click();
  const answers = page.getByRole("button", { name: /grades? · nota até/ });
  for (let round = 0; round < 12; round += 1) {
    if (page.url().includes("s=pronta")) break;
    await answers.first().click();
    await page.waitForTimeout(300);
  }
  await expect(page.getByRole("heading", { name: "Achou!" })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Copiar os 3 códigos" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Disco", exact: true }).click();
  await expect(page.getByText("de 100", { exact: true })).toBeVisible();
});
