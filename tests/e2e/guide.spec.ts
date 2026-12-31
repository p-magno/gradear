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
  await expect(page.getByLabel("Baralho de semanas")).toBeVisible();
  await page.getByRole("button", { name: "Por horário" }).click();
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

test("a weekday replaces any free day even with both priorities in use", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#d=FGA0146,FGA0108,FGA0157&s=caminho");
  const button = (name: RegExp) => page.getByRole("button", { name });
  await button(/Começar/).click();
  await button(/Sábado livre/).click();
  await button(/Um dia livre/).click();
  await expect(button(/Sexta livre/)).toContainText("2ficariam");
  await button(/Sexta livre/).click();
  await expect(button(/Um dia livre/)).toHaveAttribute("aria-pressed", "false");
  await page.getByText("Escolher de segunda a quinta").click();
  await expect(button(/Terça livre/)).toBeDisabled();
  await button(/Segunda livre/).click();
  await expect(button(/Sábado livre/)).toContainText("4restam");
  await expect(button(/Sexta livre/)).toHaveAttribute("aria-pressed", "false");
  await button(/Um dia livre/).click();
  await expect(button(/Sábado livre/)).toContainText("6restam");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("optional filters count schedules across both questions on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/#d=FGA0146&s=caminho");
  const button = (name: RegExp) => page.getByRole("button", { name });
  await button(/Começar/).click();
  await button(/Aulas em menos dias/).click();
  await expect(button(/Manhãs livres/)).toContainText("1ficariam");
  await expect(button(/Tardes livres/)).toBeDisabled();
  await button(/Manhãs livres/).click();
  await expect(button(/Aulas em menos dias/)).toContainText("1restam");
  await button(/Continuar/).click();
  await button(/Sair à noite e voltar de manhã/).click();
  await expect(button(/Sair à noite e voltar de manhã/)).toContainText(
    "1restam",
  );
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await button(/Voltar/)
    .first()
    .click();
  await expect(button(/Manhãs livres/)).toHaveAttribute("aria-pressed", "true");
});

for (const [width, height] of [
  [390, 844],
  [1440, 900],
]) {
  test(`a judged card slides out of the deck on a screen ${width} px wide`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto(`/#d=${COURSES}&s=caminho`);
    await page.getByRole("button", { name: /Começar/ }).click();
    await page.getByRole("button", { name: /Continuar/ }).click();
    await page.getByRole("button", { name: /Ver finalistas/ }).click();
    await expect(page.getByText(/^1 de \d+$/)).toBeVisible();
    await page.getByLabel("Baralho de semanas").focus();

    // The slide is held at its start and near its end, to be measured without a race.
    const slide = await page.evaluate(async () => {
      const deck = document.activeElement!;
      const top = deck.querySelector(":scope > :not([inert])")!;
      const place = (el: Element) => {
        const { x, y, width } = el.getBoundingClientRect();
        return [x, y, width].map(Math.round);
      };
      const before = place(top);
      deck.dispatchEvent(
        new KeyboardEvent("keydown", { key: "ArrowRight", bubbles: true }),
      );
      await Promise.resolve();
      const card = document.querySelector('[data-testid="leaving"]')!;
      const [run] = card.getAnimations();
      run.pause();
      run.currentTime = 0;
      const start = place(card);
      run.currentTime = 190;
      const wider = [
        document.documentElement,
        document.querySelector(".content")!,
      ].map((el) => el.scrollWidth - el.clientWidth);
      const [end] = place(card);
      run.play();
      return { before, start, moved: end - start[0], wider };
    });
    expect(slide.start).toEqual(slide.before);
    // More than half of the card is past its place.
    expect(slide.moved).toBeGreaterThan(slide.before[2] / 2);
    expect(slide.wider).toEqual([0, 0]);

    await expect(page.getByTestId("leaving")).toHaveCount(0);
    for (const key of ["ArrowLeft", "ArrowRight", "ArrowLeft"]) {
      await page.keyboard.press(key);
    }
    await expect(page.getByText(/^5 de \d+$/)).toBeVisible();
    await expect(page.getByText("2 guardadas")).toBeVisible();
    await expect(page.getByTestId("leaving")).toHaveCount(0);
  });
}
