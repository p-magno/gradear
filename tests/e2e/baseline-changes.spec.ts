import { expect, type Page, test } from "@playwright/test";

const OPEN_WEEK = "/#d=FGA0146,FGA0313&c=gama&s=semana&a=FGA0146-01.FGA0313-01";
const LOST_LINK =
  "/#d=FGA0146,FGA0313&c=gama&s=pronta&a=FGA0146-99.FGA0313-01&f=FGA0146-99";

async function mockChanges(page: Page, changes: object) {
  await page.route("**/data/changes.json", async (route) => {
    await route.fulfill({ status: 200, json: changes });
  });
}

test.use({
  serviceWorkers: "block",
  viewport: { width: 390, height: 844 },
  hasTouch: true,
  isMobile: true,
});

test("marks opened and moved sections on a clean browser opened by link", async ({
  page,
}) => {
  await mockChanges(page, {
    version: 1,
    term: "2027.1",
    at: "2027-01-18",
    courses: {
      FGA0146: { since: "2026-12-19", opened: ["01"] },
      FGA0313: {
        since: "2026-12-21",
        moved: { "01": "seg e qua 08:00–09:50" },
      },
    },
  });
  await page.goto(OPEN_WEEK);
  const week = page.getByRole("region", { name: "Grade aberta" });
  await expect(week.getByText("abriu depois de 19/12")).toBeVisible();
  await expect(week.getByText("horário mudou depois de 21/12")).toBeVisible();
  await expect(week.getByText(/não é em tempo real/i)).toBeVisible();
  await expect(
    page.getByRole("region", { name: "O que mudou nas turmas" }),
  ).toHaveCount(0);
});

test("warns discreetly when a section from the link left the list", async ({
  page,
}) => {
  await mockChanges(page, {
    version: 1,
    term: "2027.1",
    at: "2027-01-18",
    courses: {
      FGA0146: {
        since: "2026-12-19",
        gone: { "99": "ter e qui 12:00–13:50" },
      },
    },
  });
  await page.goto(LOST_LINK);
  await expect(
    page.getByText(/turma 99.*saiu da lista depois de 19\/12/i),
  ).toBeVisible();
});

test("shows no badge when there are no changes", async ({ page }) => {
  await mockChanges(page, {
    version: 1,
    term: "2027.1",
    at: "2026-12-19",
    courses: {},
  });
  await page.goto(OPEN_WEEK);
  await expect(page.getByRole("heading", { name: "Sua semana" })).toBeVisible();
  await expect(page.getByText(/depois de \d\d\/\d\d/i)).toHaveCount(0);
});

test.describe("offline with service worker enabled", () => {
  test.use({ serviceWorkers: "allow" });

  test("keeps baseline badges working offline after the first visit", async ({
    browser,
    baseURL,
  }) => {
    const context = await browser.newContext({
      serviceWorkers: "allow",
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const page = await context.newPage();
    let routeHits = 0;
    const handler = async (
      route: Parameters<Parameters<Page["route"]>[1]>[0],
    ) => {
      routeHits++;
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        json: {
          version: 1,
          term: "2027.1",
          at: "2027-01-18",
          courses: {
            FGA0146: { since: "2026-12-19", opened: ["01"] },
          },
        },
      });
    };
    await context.route("**/data/changes.json", handler);
    await page.goto(`${baseURL}${OPEN_WEEK}`);
    const week = page.getByRole("region", { name: "Grade aberta" });
    await expect(week.getByText("abriu depois de 19/12")).toBeVisible();
    // Wait until the service worker is active and controlling this client, then let it cache changes.json
    await page.evaluate(async () => {
      await navigator.serviceWorker.ready;
    });
    await page.reload();
    await expect(week.getByText("abriu depois de 19/12")).toBeVisible();
    const cached = await page.evaluate(async () =>
      Boolean(await caches.match("/data/changes.json")),
    );
    expect(cached).toBe(true);

    // Remove the fake route and go truly offline: the response must come from the service worker cache
    const hitsBeforeOffline = routeHits;
    await context.unroute("**/data/changes.json", handler);
    await context.setOffline(true);
    await page.reload();
    await expect(week.getByText("abriu depois de 19/12")).toBeVisible();
    expect(routeHits).toBe(hitsBeforeOffline);
    await context.close();
  });
});
