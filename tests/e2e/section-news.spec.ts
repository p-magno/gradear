import { expect, type Page, test } from "@playwright/test";

const CHOSEN =
  "/#d=FGA0146,FGA0313,FGA0073&c=gama&s=pronta&a=FGA0146-01.FGA0313-01.FGA0073-01";

type Section = { id: string; meetingTimes: string };
type Data = {
  offering: {
    collectedAt: string;
    courses: { code: string; sections: Section[] }[];
  };
};

/** The list of a later day: only the public file changes, as when the site is published again. */
async function publish(page: Page, change: (sections: Sections) => void) {
  await page.unrouteAll();
  await page.route("**/data/term.json", async (route) => {
    const response = await route.fetch();
    const data: Data = await response.json();
    data.offering.collectedAt = "2027-01-18";
    change(
      (code) =>
        data.offering.courses.find((course) => course.code === code)
          ?.sections ?? [],
    );
    await route.fulfill({ response, json: data });
  });
}
type Sections = (code: string) => Section[];

test.use({
  // The page asks the network itself: the service worker would answer before the route.
  serviceWorkers: "block",
  viewport: { width: 390, height: 664 },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 3,
});

test("who comes back is told what changed, until it is read", async ({
  page,
}) => {
  const notice = page.getByRole("region", { name: "O que mudou nas turmas" });
  await page.goto(CHOSEN);
  await expect(
    page.getByRole("heading", { name: "Grade escolhida" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Grade escolhida" }),
  ).toBeVisible();
  await expect(notice).toHaveCount(0);

  await publish(page, (sections) => {
    sections("FGA0146").shift();
    sections("FGA0313")[0].meetingTimes = "35N12";
    sections("FGA0073").push({
      ...sections("FGA0073")[0],
      id: "09",
      meetingTimes: "46N34",
    });
  });
  await page.reload();
  await expect(notice.getByRole("listitem").first()).toContainText(
    "Estruturas de Dados 1, turma 01Era ter e qui 12:00–13:50. Não está mais na lista.",
  );
  await expect(notice).toContainText(
    "Era ter e qui 10:00–11:50. Agora é ter e qui 19:00–20:40.",
  );
  await expect(notice).toContainText("turma 09 · qua e sex 20:50–22:30 · Gama");
  await expect(notice).toContainText("lida em 18/01/2027 ou depois");
  const overflow = await page
    .locator(".content")
    .evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBe(0);

  await page.reload();
  await notice.getByRole("button", { name: "Refazer as grades" }).tap();
  await expect(
    page.getByRole("list", { name: "Melhores grades" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("list", { name: "Melhores grades" }),
  ).toBeVisible();
  await expect(notice).toHaveCount(0);
});

test("a section that opened is celebrated on the first visit that tells it", async ({
  page,
}) => {
  const title = (name: string) =>
    page.getByRole("heading", { name, exact: true });
  const settled = page.getByRole("heading", { name: "Grade escolhida" });
  await page.goto(CHOSEN);
  await expect(settled).toBeVisible();
  await publish(page, (sections) =>
    sections("FGA0073").push({
      ...sections("FGA0073")[0],
      id: "09",
      meetingTimes: "46N34",
    }),
  );
  await page.reload();
  await expect(title("Abriu turma!")).toBeVisible();
  await expect(page.getByText("ABRIU TURMA!", { exact: true })).toBeVisible();
  expect(
    await title("Abriu turma!").evaluate(
      (heading) => getComputedStyle(heading).animationName,
    ),
  ).toBe("arrive");

  await page.reload();
  await expect(title("Abriu turma")).toBeVisible();
  await expect(page.getByText("ABRIU TURMA!")).toHaveCount(0);
});
