import { expect, type Page, test } from "@playwright/test";

const LIST = "d=FGA0146,FGA0108,FGA0157,FGA0313&c=gama";
const CHOSEN = "a=FGA0146-02.FGA0108-01.FGA0157-01.FGA0313-01";
const PHONE = { hasTouch: true, isMobile: true, deviceScaleFactor: 3 };

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name, exact: typeof name === "string" });
/** The bar of the touched hour. */
const bar = (page: Page, name: RegExp) => page.getByRole("group", { name });

for (const width of [360, 390]) {
  test.describe(`a phone ${width} px wide`, () => {
    test.use({ ...PHONE, viewport: { width, height: 780 } });

    test("marks an hour with a class, keeps the week, and another one fits", async ({
      page,
    }) => {
      await page.goto(`/#${LIST}&s=pronta&${CHOSEN}`);
      const hour = button(page, /^Terça 10:00, Requisitos de Software$/);
      await hour.tap();
      const opened = bar(page, /^Terça 10:00–10:55/);
      await expect(opened).toBeFocused();
      const tabs = await page
        .getByRole("navigation", { name: "Principal" })
        .boundingBox();
      for (const name of ["Evitar", "Não posso"]) {
        const box = (await opened.getByRole("button", { name }).boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(44);
        expect(box.width).toBeGreaterThanOrEqual(44);
        expect(box.y + box.height).toBeLessThanOrEqual(tabs!.y + 0.5);
      }
      // The hour is not under its own bar.
      const [slot, foot] = [
        await hour.boundingBox(),
        await opened.boundingBox(),
      ];
      expect(slot!.height).toBeGreaterThanOrEqual(43.5);
      expect(slot!.y + slot!.height).toBeLessThanOrEqual(foot!.y + 1);

      await opened.getByRole("button", { name: "Não posso" }).tap();
      const marked = button(page, /^Terça 10:00.*não posso$/);
      await expect(marked).toBeFocused();
      await expect(
        page.getByText("“Não posso” tirou 1 turma da busca.").first(),
      ).toBeVisible();
      await expect(
        page.getByText(/Esta grade tem aula em ter 10:00–10:55/).first(),
      ).toBeVisible();
      // The word fits in the square.
      const over = await marked.evaluate((square) => {
        const word = document.createRange();
        word.selectNodeContents(square);
        const [text, room] = [word, square].map((el) =>
          el.getBoundingClientRect(),
        );
        return Math.max(room.left - text.left, text.right - room.right);
      });
      expect(over).toBeLessThanOrEqual(0);

      expect(page.url()).not.toMatch(/posso|blocked/);
      await page.reload();
      await expect(button(page, /^Terça 10:00.*não posso$/)).toBeVisible();
      await button(page, /^Ver outra · \d+ grades$/).tap();
      await expect(
        page.getByText(/Esta grade tem aula em/).first(),
      ).toBeHidden();
    });
  });
}

test("a link opens the same week for who marked nothing, and carries no mark", async ({
  page,
  browser,
}) => {
  await page.goto(`/#${LIST}&s=semana&${CHOSEN}`);
  await button(page, /^Terça 10:00, /).click();
  await button(page, "Não posso").click();
  await expect(button(page, /^Terça 10:00.*não posso$/)).toBeVisible();
  const friend = await browser.newContext();
  const theirs = await friend.newPage();
  await theirs.goto(page.url());
  await expect(
    button(theirs, "Terça 10:00, Requisitos de Software"),
  ).toBeVisible();
  await expect(theirs.getByText(/não pode/)).toHaveCount(0);
  await friend.close();
});

test("marks, changes and clears an hour with the keyboard alone", async ({
  page,
}) => {
  await page.goto(`/#${LIST}&s=semana&${CHOSEN}`);
  await button(page, "Quarta 08:00").focus();
  await page.keyboard.press("Enter");
  await expect(bar(page, /^Quarta 08:00–08:55$/)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Evitar")).toBeFocused();
  await page.keyboard.press("Enter");
  const avoided = button(page, "Quarta 08:00, evitar");
  await expect(avoided).toBeFocused();
  await expect(page).toHaveURL(/e=0\.0\.1\.0\.0\.0/);

  await page.keyboard.press("Enter");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Space");
  const blocked = button(page, "Quarta 08:00, não posso");
  await expect(blocked).toBeFocused();
  await expect(page).not.toHaveURL(/e=/);

  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(blocked).toBeFocused();
  await page.keyboard.press("Enter");
  for (let i = 0; i < 3; i++) await page.keyboard.press("Tab");
  await expect(button(page, "Limpar")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(button(page, "Quarta 08:00")).toBeFocused();
});

test("a required course with no section left says which hour to free", async ({
  page,
}) => {
  // FGA0313 is given on Tuesday and Thursday at 10:00, or on Monday and Wednesday at 16:00.
  await page.addInitScript(() =>
    localStorage.setItem("gradear.blocked", "[256,4,0,0,0,0]"),
  );
  await page.goto("/#d=FGA0146,FGA0313&c=gama&s=grades");
  await expect(
    page.getByText(
      "Requisitos de Software ficou sem turma: todas têm aula em horário que você não pode.",
    ),
  ).toBeVisible();
  await button(page, /^Liberar seg 16:00–16:55 \(\d+ grades?\)$/).click();
  await expect(
    page.getByRole("list", { name: "Melhores grades" }),
  ).toBeVisible();
  await expect(page.locator("#panel-title")).toBeFocused();
});

test.describe("the arrow in chalk on the calendar", () => {
  test.use({ ...PHONE, viewport: { width: 390, height: 780 } });

  test("points to an hour, inside the screen, until one is touched", async ({
    page,
  }) => {
    await page.goto(`/#${LIST}&s=semana&${CHOSEN}`);
    const arrow = page.getByTestId("chalk-arrow").locator("visible=true");
    await expect(arrow).toHaveCount(1);
    const drawn = await arrow.locator("svg").evaluateAll((parts) =>
      parts.map((part) => {
        const { left, right } = part.getBoundingClientRect();
        return { left, right };
      }),
    );
    for (const { left, right } of drawn) {
      expect(left).toBeGreaterThanOrEqual(8);
      expect(right).toBeLessThanOrEqual(382);
    }
    await button(page, "Segunda 08:00").tap();
    await expect(arrow).toHaveCount(0);
    await page.reload();
    await expect(button(page, "Segunda 08:00")).toBeVisible();
    await expect(arrow).toHaveCount(0);
  });
});

for (const width of [320, 390]) {
  test.describe(`free hours on the chosen schedule at ${width}px`, () => {
    test.use({ ...PHONE, viewport: { width, height: 844 } });

    test("centers the mark with room on both sides", async ({ page }) => {
      await page.goto(`/#${LIST}&s=pronta&${CHOSEN}`);
      await button(page, "Quarta 16:00").tap();
      await button(page, "Não posso").tap();
      const marked = button(page, "Quarta 16:00, não posso");
      await page.evaluate(() => document.fonts.ready);
      for (const font of ["", "Verdana, sans-serif"]) {
        const [left, right] = await marked.evaluate((square, family) => {
          square.style.fontFamily = family;
          const word = document.createRange();
          word.selectNodeContents(square);
          const text = word.getBoundingClientRect();
          const room = square.getBoundingClientRect();
          return [text.left - room.left, room.right - text.right];
        }, font);
        expect(Math.min(left, right)).toBeGreaterThanOrEqual(4);
        expect(Math.abs(left - right)).toBeLessThan(1);
      }
    });
  });
}
