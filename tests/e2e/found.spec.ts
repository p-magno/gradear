import { type Page, expect, test } from "@playwright/test";

const LIST = "/#d=FGA0146,FGA0157,FGA0313&s=grades";

const title = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });
const motion = (page: Page, name: string) =>
  title(page, name).evaluate((heading) => {
    const { animationName, animationDuration } = getComputedStyle(heading);
    return [animationName, animationDuration];
  });

/** Picks the second schedule of the list and opens the screen of the chosen one. */
async function pick(page: Page) {
  await page.goto(LIST);
  await page
    .getByRole("list", { name: "Melhores grades" })
    .getByRole("button", { name: /Grade #02/ })
    .click();
  await page
    .getByRole("complementary", { name: "Menu" })
    .getByRole("button", { name: "Grade escolhida" })
    .click();
}

test("the title celebrates the choice once", async ({ page }) => {
  await pick(page);
  await expect(title(page, "Achou!")).toBeFocused();
  await expect(page.getByText("ACHOOU!", { exact: true })).toBeVisible();
  await expect(page.getByText(/^Grade #2 · nota \d+$/)).toBeVisible();
  expect(await motion(page, "Achou!")).toEqual(["arrive", "0.2s"]);

  await page.reload();
  await expect(title(page, "Grade escolhida")).toBeVisible();
  await expect(page.getByText("ACHOOU!")).toHaveCount(0);
  expect((await motion(page, "Grade escolhida"))[0]).toBe("none");
});

test("the title does not move for who asks for less motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await pick(page);
  await expect(title(page, "Achou!")).toBeFocused();
  expect((await motion(page, "Achou!"))[0]).toBe("none");
});
