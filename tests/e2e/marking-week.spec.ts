import { type Page, expect, test } from "@playwright/test";

const LIST = "d=FGA0146,FGA0108,FGA0157,FGA0313&c=gama";
const PATH = `/#${LIST}&s=caminho`;
const PHONE = { width: 390, height: 844 };

const button = (page: Page, name: string | RegExp) =>
  page.getByRole("button", { name });
const START = /Marque quando você não pode/;
const DECK = /Não pode em algum destes horários/;
const LINE = /^Você não pode:/;
const title = (page: Page) =>
  page.getByRole("heading", { name: "Quando você não pode?" });

async function toDeck(page: Page, answer?: RegExp) {
  await button(page, /Começar/).click();
  if (answer) await button(page, answer).click();
  await button(page, /Continuar/).click();
  await button(page, /Ver finalistas/).click();
  await expect(page.getByText(/^1 de \d+$/)).toBeVisible();
}

for (const width of [390, 320]) {
  test(`marks the hours of work on a phone ${width} px wide, before the questions`, async ({
    page,
  }) => {
    await page.setViewportSize({ ...PHONE, width });
    await page.goto(PATH);
    await button(page, START).click();
    await expect(title(page)).toBeFocused();
    // The last hour of Saturday is there, and every hour takes a finger.
    const hours = page.getByRole("button", {
      name: /^(Segunda|Terça|Quarta|Quinta|Sexta|Sábado) \d/,
    });
    await expect(hours).toHaveCount(90);
    const heights = await hours.evaluateAll((all) =>
      all.map((hour) => hour.getBoundingClientRect().height),
    );
    expect(Math.min(...heights)).toBeGreaterThanOrEqual(44);
    await expect(button(page, "Pronto · 24 grades")).toBeInViewport();

    await button(page, "Terça 16:00").click();
    await expect(button(page, "Pronto · 12 grades")).toBeInViewport();
    const marked = button(page, "Terça 16:00, não posso");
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
    await page.getByRole("button", { name: "Sábado 21:40" }).click();
    await expect(button(page, "Pronto · 12 grades")).toBeInViewport();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - window.innerWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);

    await button(page, /^Pronto/).click();
    await expect(button(page, LINE)).toBeFocused();
    await expect(button(page, LINE)).toContainText("ter 16:00–16:55");
    await expect(page.getByText(/^Há 12 grades sem choque/)).toBeVisible();
    expect(page.url()).toContain(PATH);
  });
}

test("marks with the keyboard, from the line and back to it", async ({
  page,
}) => {
  await page.goto(PATH);
  await button(page, START).focus();
  await page.keyboard.press("Enter");
  await expect(title(page)).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(button(page, "Segunda 08:00")).toBeFocused();
  await page.keyboard.press("Space");
  // The focus stays on the hour, which now says its mark.
  await expect(button(page, "Segunda 08:00, não posso")).toBeFocused();
  await button(page, /^Pronto/).focus();
  await page.keyboard.press("Enter");
  await expect(button(page, LINE)).toBeFocused();
});

test("a mark in the deck deals the cards again, and the answers and the kept week stay", async ({
  page,
}) => {
  await page.goto(PATH);
  await toDeck(page, /Um dia livre/);
  await button(page, /^Guardar/).click();
  await button(page, DECK).click();
  await button(page, "Terça 10:00").click();
  await button(page, /^Pronto/).click();
  await expect(page.getByText(/^1 de \d+$/)).toBeVisible();
  await page.reload();
  await expect(page.getByText("Pergunta 3 de 3")).toBeVisible();
  await expect(page.getByText("A oferta mudou")).toHaveCount(0);
  await expect(button(page, LINE)).toContainText("ter 10:00–10:55");
  await button(page, "1 guardada").click();
  await expect(
    page.getByRole("dialog").getByText(/^Tem aula em ter 10:00–10:55/),
  ).toBeVisible();
});

test("the mark is one in the three places, and is not in the link", async ({
  page,
  browser,
}) => {
  await page.goto(PATH);
  await button(page, START).click();
  await button(page, "Terça 16:00").click();
  await button(page, /^Pronto/).click();
  await page.goto(`/#${LIST}&s=semana`);
  await expect(button(page, /^Terça 16:00.*, não posso$/)).toBeVisible();
  await button(page, /^Terça 16:00/).click();
  await button(page, "Limpar").click();
  await page.goto(PATH);
  await expect(button(page, START)).toBeVisible();

  await button(page, START).click();
  await button(page, "Terça 16:00").click();
  await button(page, /^Pronto/).click();
  const other = await (await browser.newContext()).newPage();
  await other.goto(page.url());
  await expect(other.getByText(/^Há 24 grades sem choque/)).toBeVisible();
  await expect(button(other, LINE)).toHaveCount(0);
});
