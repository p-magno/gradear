import { expect, test } from "@playwright/test";

const SAVED = "#t=2027.1&c=FGA0001";

test("the old address takes the student to the new one, with the saved choices", async ({
  page,
  baseURL,
}) => {
  // Both addresses are answered by the site under test: nothing leaves this computer.
  await page.route(/^https:\/\/gradear\.(vercel\.app|com\.br)\//, (route) => {
    const { pathname, search } = new URL(route.request().url());
    return route
      .fetch({ url: `${baseURL}${pathname}${search}` })
      .then((response) => route.fulfill({ response }));
  });
  await page.addInitScript((saved) => {
    if (location.hostname === "gradear.vercel.app")
      localStorage.setItem("gradear.choices", saved);
  }, SAVED);

  await page.goto("https://gradear.vercel.app/opinioes");
  await page.waitForURL(`https://gradear.com.br/opinioes${SAVED}`);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    "https://gradear.com.br/opinioes",
  );
  // The page of the opinions links back without the choices: they must be saved by now.
  await page.goto("https://gradear.com.br/");
  expect(
    await page.evaluate(() => localStorage.getItem("gradear.choices")),
  ).toBe(SAVED);

  // Leaves the site before the routes go, so no request escapes, and waits for those on the way.
  await page.goto("about:blank");
  await page.unrouteAll({ behavior: "wait" });
});
