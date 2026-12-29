import { expect, type Page, test } from "@playwright/test";
import { FIVE_CODES, FIVE_REQUIRED } from "../fixtures/five-required";

// Three of these five have their only section at the same time: with all of them required there is
// no schedule, and letting one go is not enough.
const LIST = `d=${FIVE_CODES.join()}&c=darcy-ribeiro`;

async function withTheFive(page: Page) {
  await page.route("**/data/term.json", async (route) => {
    const response = await route.fetch();
    const data = await response.json();
    data.offering.courses.push(...FIVE_REQUIRED);
    await route.fulfill({ response, json: data });
  });
}

for (const width of [360, 390]) {
  test.describe(`a phone ${width} px wide with no schedule`, () => {
    test.use({
      viewport: { width, height: 664 },
      hasTouch: true,
      isMobile: true,
      deviceScaleFactor: 3,
    });

    test("one touch on the guided path leads to the schedules", async ({
      page,
    }) => {
      await withTheFive(page);
      await page.goto(`/#${LIST}&s=caminho`);
      await expect(
        page.getByRole("heading", {
          name: "Ainda não dá para montar a grade.",
        }),
      ).toBeVisible();
      await expect(
        page.getByText(/batem entre si: seg e qua 16:00–17:50/),
      ).toBeVisible();
      await expect(page.getByRole("button", { name: /Começar/ })).toHaveCount(
        0,
      );
      const overflow = await page
        .locator(".content")
        .evaluate((el) => el.scrollWidth - el.clientWidth);
      expect(overflow).toBe(0);

      const keep = page.getByRole("button", { name: /^Ficar com/ });
      await expect(keep).toHaveCount(3);
      await keep.first().tap();
      await expect(page.getByText(/^Há 11 grades sem choque/)).toBeVisible();
      await page.getByRole("button", { name: /Começar/ }).tap();
      await expect(
        page.getByRole("heading", { name: /não pode faltar/ }),
      ).toBeVisible();
    });

    test("the list of schedules has the same way out", async ({ page }) => {
      await withTheFive(page);
      await page.goto(`/#${LIST}&s=grades`);
      await page
        .getByRole("button", { name: /^Ficar com Historia da Lingua/ })
        .tap();
      await expect(page.getByText(/^11 grades possíveis/)).toBeVisible();
      await expect(
        page.getByRole("list", { name: "Melhores grades" }),
      ).toBeVisible();
    });
  });
}
