import { expect, test } from "@playwright/test";

test("browser reports once without the error message or referrer", async ({
  page,
}) => {
  await page.goto("/");
  const response = page.waitForResponse("**/api/client-error");
  await page.evaluate(() =>
    window.dispatchEvent(
      new ErrorEvent("error", { message: "private example" }),
    ),
  );
  const received = await response;
  expect(received.status()).toBe(204);
  expect(received.request().postData()).toBeNull();
  expect(await received.request().headerValue("referer")).toBeNull();
});
