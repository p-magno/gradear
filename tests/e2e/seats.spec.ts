import { expect, test } from "@playwright/test";

// The page is built once and opened on any day: the notice about the seats follows the clock of
// the device, by the instant, also when the device is in another time zone.
test.use({ timezoneId: "Asia/Tokyo" });

test("the notice about the seats changes when the extraordinary enrollment opens", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  const codes = page.getByRole("region", { name: "Códigos do SIGAA" });

  await page.clock.install({ time: new Date("2027-03-08T23:58:00-03:00") });
  await page.goto("/#d=FGA0146,FGA0157,FGA0313&s=pronta");
  await expect(codes.getByText(/podem ser reservadas/)).toBeVisible();

  await page.clock.fastForward("05:00");
  await expect(codes.getByText(/podem ser reservadas/)).toHaveCount(0);

  await page.clock.setSystemTime(new Date("2027-03-10T13:58:00-03:00"));
  await page.clock.runFor("01:00");
  await expect(codes.getByRole("listitem")).toHaveCount(3);
  await expect(codes.getByText(/ordem de chegada/)).toHaveCount(0);

  await page.clock.runFor("02:00");
  await expect(codes.getByText(/ordem de chegada/)).toBeVisible();
  await expect(codes.getByText(/reservada/)).toHaveCount(0);
  expect(errors).toEqual([]);
});
