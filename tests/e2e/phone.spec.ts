import { expect, type Locator, type Page, test } from "@playwright/test";

const COURSES = "FGA0146,FGA0108,FGA0157,FGA0313,FGA0073,FGA0071";
const PHONE = { hasTouch: true, isMobile: true, deviceScaleFactor: 3 };

/** Long names, as the real offering has them: the week must still fit them. */
async function withLongNames(page: Page) {
  await page.route("**/data/term.json", async (route) => {
    const response = await route.fetch();
    const text = (await response.text())
      .replaceAll(
        "REQUISITOS DE SOFTWARE",
        "ENGENHARIA DE REQUISITOS E GERENCIAMENTO DE SOFTWARE",
      )
      .replaceAll(
        "ESTRUTURAS DE DADOS 1",
        "ESTRUTURAS DE DADOS E ALGORITMOS AVANCADOS 1",
      );
    await route.fulfill({ response, body: text });
  });
}

async function toQuestion(page: Page) {
  await page.goto(`/#d=${COURSES}&s=caminho`);
  await page.getByRole("button", { name: /Começar/ }).click();
}

async function aboveTabs(page: Page, button: Locator) {
  await expect(button).toBeVisible();
  const box = await button.boundingBox();
  const tabs = await page
    .getByRole("navigation", { name: "Principal" })
    .boundingBox();
  expect(box).not.toBeNull();
  expect(tabs).not.toBeNull();
  expect(box!.x + box!.width).toBeLessThanOrEqual(tabs!.x + tabs!.width);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(tabs!.y + 0.5);
}

async function clipped(page: Page) {
  return page.evaluate(() =>
    [
      ...document.querySelectorAll<HTMLElement>(
        '[role="group"][aria-label^="Semana"] > div > :is(button, [role="img"])',
      ),
    ]
      .filter(
        (el) =>
          el.scrollHeight > el.clientHeight || el.scrollWidth > el.clientWidth,
      )
      .map(
        (el) =>
          `${el.innerText.replace(/\n/g, " | ")} (${el.scrollWidth}x${el.scrollHeight} in ${el.clientWidth}x${el.clientHeight})`,
      ),
  );
}

for (const width of [360, 390]) {
  test.describe(`a phone ${width} px wide`, () => {
    test.use({ viewport: { width, height: 664 }, ...PHONE });

    test("the button that moves on is above the tabs in every question", async ({
      page,
    }) => {
      await toQuestion(page);
      await aboveTabs(page, page.getByRole("button", { name: /Continuar/ }));
      await page.getByRole("button", { name: /Continuar/ }).click();
      await aboveTabs(
        page,
        page.getByRole("button", { name: /Ver finalistas/ }),
      );
      await page.getByRole("button", { name: /Ver finalistas/ }).click();
      await aboveTabs(page, page.getByRole("button", { name: "Guardar" }));
      await aboveTabs(page, page.getByRole("button", { name: "Descartar" }));
      await page.getByRole("button", { name: "Por horário" }).click();
      await aboveTabs(
        page,
        page.getByRole("button", { name: /Ficar com a melhor/ }),
      );
    });

    test("the content uses the width of the phone", async ({ page }) => {
      await page.goto(`/#d=${COURSES}&s=grades`);
      const padding = await page
        .locator(".content")
        .evaluate((el) => getComputedStyle(el).paddingInline);
      expect(padding).toBe("14px");
      const overflow = await page
        .locator(".content")
        .evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(overflow).toBe(0);
    });

    test("the action bar is solid and does not hide the last option", async ({
      page,
    }) => {
      await toQuestion(page);
      const bar = page.locator(".action-bar");
      const background = await bar.evaluate(
        (el) => getComputedStyle(el).backgroundColor,
      );
      expect(background).not.toMatch(/rgba\(.*, 0\)|transparent/);
      await page
        .locator("main")
        .evaluate((el) => el.scrollTo(0, el.scrollHeight));
      const last = await page
        .getByRole("list")
        .last()
        .getByRole("button")
        .last()
        .boundingBox();
      const barBox = await bar.boundingBox();
      expect(last!.y + last!.height).toBeLessThanOrEqual(barBox!.y + 0.5);
    });

    test("the deck does not talk about the keyboard", async ({ page }) => {
      await toQuestion(page);
      await page.getByRole("button", { name: /Continuar/ }).click();
      await page.getByRole("button", { name: /Ver finalistas/ }).click();
      await page.getByRole("button", { name: "Baralho" }).click();
      await expect(page.getByText(/Deslize para guardar/)).toBeVisible();
      await expect(page.getByText(/setas do teclado/)).toBeHidden();
    });
  });
}

test("on a computer the action row stays in the flow", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await toQuestion(page);
  const position = await page
    .locator(".action-bar")
    .evaluate((el) => getComputedStyle(el).position);
  expect(position).toBe("static");
  await page.getByRole("button", { name: /Continuar/ }).click();
  await page.getByRole("button", { name: /Ver finalistas/ }).click();
  await page.getByRole("button", { name: "Baralho" }).click();
  await expect(page.getByText(/setas do teclado/)).toBeVisible();
});

for (const [width, height] of [
  [360, 664],
  [390, 664],
  [430, 664],
  [1280, 800],
  [1440, 900],
]) {
  test(`no block of the week is cut on a screen ${width} px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await withLongNames(page);
    await toQuestion(page);
    await page.getByRole("button", { name: /Continuar/ }).click();
    await page.getByRole("button", { name: /Ver finalistas/ }).click();
    await page.getByRole("button", { name: "Por horário" }).click();
    const week = page.getByRole("group", { name: /^Semana com/ });
    await expect(week).toBeVisible();
    expect(await clipped(page)).toEqual([]);
    await page.getByRole("button", { name: "Baralho" }).click();
    await expect(page.getByText(/^1 de \d+$/)).toBeVisible();
    for (let card = 0; card < 4; card++) {
      expect(await clipped(page)).toEqual([]);
      await page.getByRole("button", { name: "Descartar" }).click();
    }
  });
}

test("the name of a block keeps what tells the courses apart", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 664 });
  await toQuestion(page);
  await page.getByRole("button", { name: /Continuar/ }).click();
  await page.getByRole("button", { name: /Ver finalistas/ }).click();
  await page.getByRole("button", { name: "Baralho" }).click();
  const text = await page
    .getByRole("group", { name: /^Semana da grade/ })
    .innerText();
  expect(text).toMatch(/\(P\)/);
  expect(text).toMatch(/T\. \d\d/);
});

for (const width of [360, 1280, 1366, 1440]) {
  test(`no word of a block is broken in the deck ${width} px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await toQuestion(page);
    await page.getByRole("button", { name: /Continuar/ }).click();
    await page.getByRole("button", { name: /Ver finalistas/ }).click();
    const week = page.getByRole("group", { name: /^Semana da grade/ });
    await expect(week).toBeVisible();
    // Linux and Windows lose 15 px to a scroll bar. Where it floats, as on a Mac, take them off:
    // the columns are then the same everywhere, the narrowest there are.
    const bar = await page
      .locator(".content")
      .evaluate((el) => (el as HTMLElement).offsetWidth - el.clientWidth);
    await page.setViewportSize({
      width: bar > 0 ? width : width - 15,
      height: 800,
    });
    // A word whose letters stand on more than one line.
    const broken = await week.evaluate((grid) =>
      [...grid.querySelectorAll('[role="img"] > span:first-of-type')].flatMap(
        (label) => {
          const text = label.firstChild as Text;
          return [...text.data.matchAll(/\S+/g)].flatMap(
            ({ 0: word, index }) => {
              const range = document.createRange();
              range.setStart(text, index);
              range.setEnd(text, index + word.length);
              const lines = new Set(
                [...range.getClientRects()].map(({ top }) => Math.round(top)),
              );
              return lines.size > 1 ? [word] : [];
            },
          );
        },
      ),
    );
    expect(broken).toEqual([]);
  });
}
