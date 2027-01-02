import { type Locator, type Page, expect, test } from "@playwright/test";
import { ARM } from "../../src/app/result/geometry";

const READY = "/#d=FGA0146,FGA0157,FGA0313&s=pronta";
const PHONE = { width: 390, height: 844 };
const arm = (page: Page) =>
  page.getByRole("button", { name: /^Braço do disco: / });
const play = (page: Page, name: string) =>
  page.getByRole("button", { name, exact: true });

async function openRecord(page: Page, address = READY) {
  // In silence the week goes by without the recordings, and nothing is heard in the test.
  await page.addInitScript(() => localStorage.setItem("gradear.sound", "off"));
  await page.goto(address);
  await page.getByRole("button", { name: "Disco", exact: true }).click();
  await expect(page.getByTestId("disc")).toBeVisible();
}

const middleOf = async (part: Locator) => {
  const box = await part.boundingBox();
  if (!box) throw new Error("not on the screen");
  return {
    ...box,
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
  };
};

/** Where the tip is on the screen, from the centre of the record: read from what is drawn. */
async function tipSeen(page: Page) {
  const disc = await middleOf(page.getByTestId("disc"));
  const base = await middleOf(page.getByTestId("arm-base"));
  const needle = await middleOf(page.getByTestId("needle"));
  // The needle is 0.085 long, and its middle is half of it before the tip.
  const further = ARM.reach / (ARM.reach - 0.085 / 2);
  const x = base.x + (needle.x - base.x) * further - disc.x;
  const y = base.y + (needle.y - base.y) * further - disc.y;
  return {
    angle: (Math.atan2(y, x) * 180) / Math.PI,
    radius: Math.hypot(x, y) / disc.width,
  };
}
const radius = (page: Page) => async () => (await tipSeen(page)).radius;

test("on a computer the arm plays, pauses and goes in day by day", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openRecord(page);
  expect((await tipSeen(page)).radius).toBeGreaterThan(0.5);
  const size = await arm(page).evaluate((button) => [
    (button as HTMLElement).offsetWidth,
    (button as HTMLElement).offsetHeight,
  ]);
  expect(Math.min(...size)).toBeGreaterThanOrEqual(44);

  await arm(page).click();
  await expect(play(page, "Pausar")).toBeVisible();
  await expect.poll(radius(page)).toBeLessThan(0.49);
  const monday = (await tipSeen(page)).radius;
  await expect(
    page
      .getByRole("list", { name: "Onda da semana" })
      .locator("[aria-current=true]"),
  ).toContainText("Terça");
  await expect.poll(radius(page)).toBeLessThan(monday - 0.02);

  // Now the arm is over the record, and takes the click there too.
  await arm(page).click();
  await expect(play(page, "Continuar")).toBeVisible();
  await arm(page).focus();
  await page.keyboard.press("Enter");
  await expect(arm(page)).toHaveAccessibleName("Braço do disco: pausar");
  await page.keyboard.press("Space");
  await expect(arm(page)).toHaveAccessibleName("Braço do disco: continuar");
  // The ring is on the round part, as the button itself has no outline.
  await expect(page.getByTestId("arm-base")).toHaveCSS(
    "outline-style",
    "solid",
  );
});

for (const width of [768, 1024, 1440]) {
  test(`the arm at rest takes 44 px and no groove at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await openRecord(page, READY.replace("pronta", "semana"));
    // The record turns a little when it comes, and its corners with it.
    await expect
      .poll(() => page.evaluate(() => document.getAnimations().length))
      .toBe(0);
    const disc = await middleOf(page.getByTestId("disc"));
    const base = await middleOf(page.getByTestId("arm-base"));
    const [covered, missed] = await page.evaluate(
      ([disc, base]) => {
        const onArm = (x: number, y: number) =>
          !!document
            .elementFromPoint(x, y)
            ?.closest("[aria-label^='Braço do disco']");
        const covered = Array.from({ length: 720 }, (_, i) => i / 2).filter(
          (angle) => {
            // The outer edge of the first groove, in the 400 of the drawing.
            const far = (disc.width * 187) / 400;
            const at = (angle * Math.PI) / 180;
            return onArm(
              disc.x + far * Math.cos(at),
              disc.y + far * Math.sin(at),
            );
          },
        );
        const missed = [
          [0, 0],
          [-21, 0],
          [21, 0],
          [0, -21],
          [0, 21],
        ].filter(([x, y]) => !onArm(base.x + x, base.y + y));
        return [covered, missed];
      },
      [disc, base],
    );
    expect(covered).toEqual([]);
    expect(missed).toEqual([]);
  });
}

test("the record turns with a drag, and the needle lands on its edge", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openRecord(page);
  const disc = await middleOf(page.getByTestId("disc"));
  const slider = page.getByRole("slider", { name: "Girar o disco" });
  await page.mouse.move(disc.x, disc.y - disc.width * 0.4);
  await page.mouse.down();
  await page.mouse.move(disc.x + disc.width * 0.4, disc.y, { steps: 8 });
  await page.mouse.up();
  await expect(slider).toHaveValue("90");
  await expect.poll(radius(page)).toBeLessThan(0.49);
});

test("the criterion that sounds is the one that goes by the needle on the screen", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openRecord(page);
  const slider = page.getByRole("slider", { name: "Girar o disco" });
  await slider.focus();
  await page.keyboard.press("ArrowRight");
  await expect.poll(radius(page)).toBeLessThan(0.49);
  const { angle: needle } = await tipSeen(page);
  const [name, starts] = await page
    .getByRole("group", { name: "Sulcos da nota" })
    .getByRole("button")
    .nth(1)
    .evaluate(
      (groove) =>
        [
          groove.getAttribute("aria-label")?.split(" · ")[0] ?? "",
          Number(/-?[\d.]+/.exec(groove.getAttribute("transform") ?? "")?.[0]),
        ] as const,
    );
  // How far the record turns until the start of that groove is under the needle.
  const until = needle - starts;
  const told = () => slider.getAttribute("aria-valuetext");
  for (let turned = 6; turned + 6 < until; turned += 6) {
    expect(await told()).not.toContain(name);
    await page.keyboard.press("ArrowRight");
  }
  expect(await told()).not.toContain(name);
  await page.keyboard.press("ArrowRight");
  await expect(slider).toHaveAttribute("aria-valuetext", new RegExp(name));
});

test("on a phone the arm only follows the music, all of it on one screen", async ({
  page,
}) => {
  await page.setViewportSize(PHONE);
  await openRecord(page);
  await expect(page.getByTestId("arm-base")).toBeVisible();
  await expect(arm(page)).toHaveCount(0);
  await play(page, "Tocar a grade").click();
  await expect.poll(radius(page)).toBeLessThan(0.49);
  const bar = await middleOf(
    page.getByRole("navigation", { name: "Principal" }),
  );
  for (const part of [
    page.getByTestId("disc"),
    page.getByTestId("arm-base"),
    page.getByTestId("needle"),
    play(page, "Pausar"),
    page.getByRole("list", { name: "Onda da semana" }),
  ]) {
    const box = await middleOf(part);
    expect(box.y - box.height / 2).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height / 2).toBeLessThanOrEqual(bar.y - bar.height / 2);
  }
});

for (const width of [320, 390, 768, 1024, 1440]) {
  test(`the arm at rest does not make the page scroll sideways at ${width} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 844 });
    await openRecord(page, READY.replace("pronta", "semana"));
    await expect(page.getByTestId("needle")).toBeVisible();
    const [wide, room] = await page
      .locator(".content")
      .evaluate((content) => [content.scrollWidth, content.clientWidth]);
    expect(wide).toBeLessThanOrEqual(room);
  });
}

test("with reduced motion nothing spins and the arm goes at once", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1440, height: 900 });
  await openRecord(page);
  await arm(page).click();
  await expect(play(page, "Pausar")).toBeVisible();
  const move = await page
    .getByTestId("tonearm")
    .evaluate((el) => parseFloat(getComputedStyle(el).transitionDuration));
  expect(move).toBeLessThan(0.001);
  await expect.poll(radius(page)).toBeLessThan(0.49);
  // What changes still takes 0.01 ms, element by element, for a few frames. A spin never ends.
  const moving = () =>
    page.evaluate(() =>
      document
        .getAnimations()
        .filter(({ playState }) => playState === "running")
        .map(({ effect }) =>
          (effect as KeyframeEffect).target?.outerHTML.slice(0, 120),
        ),
    );
  await expect.poll(moving).toEqual([]);
});

/** Picks the second schedule of the list and opens its screen, whose title then celebrates. */
async function pick(page: Page) {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto(READY.replace("pronta", "grades"));
  await page
    .getByRole("list", { name: "Melhores grades" })
    .getByRole("button", { name: /Grade #02/ })
    .click();
  await page
    .getByRole("complementary", { name: "Menu" })
    .getByRole("button", { name: "Grade escolhida" })
    .click();
  await expect(titled(page, "Achou!")).toBeVisible();
}
const titled = (page: Page, name: string) =>
  page.getByRole("heading", { name, exact: true });
const chalk = (page: Page) => page.getByTestId("chalk-arrow");
const tab = (page: Page, name: string) =>
  page.getByRole("main").getByRole("button", { name, exact: true });

/** The parts of the arrow, each with its own box: the empty room beside them covers nothing. */
const drawn = async (page: Page) =>
  Promise.all((await chalk(page).locator("svg").all()).map(middleOf));
async function touches(page: Page, part: Locator) {
  const box = await middleOf(part);
  return (await drawn(page)).some(
    (ink) =>
      Math.abs(ink.x - box.x) < (ink.width + box.width) / 2 &&
      Math.abs(ink.y - box.y) < (ink.height + box.height) / 2,
  );
}

test("the first arrow covers nothing of the title, the tabs and the kept weeks", async ({
  page,
}) => {
  await page.addInitScript(() =>
    localStorage.setItem(
      "gradear.kept",
      JSON.stringify({
        term: "2027.1",
        weeks: ["FGA0146-01+FGA0157-01+FGA0313-01"],
      }),
    ),
  );
  await pick(page);
  for (const name of ["Achou!", "Grade escolhida"]) {
    if (name !== "Achou!") await page.reload();
    for (const width of [1440, 390, 320]) {
      await page.setViewportSize({ width, height: 844 });
      await expect(chalk(page)).toBeVisible();
      for (const part of [
        titled(page, name),
        page.getByText(/^Grade #\d+ · nota/),
        page.getByRole("button", { name: "1 guardada" }),
        tab(page, "Semana"),
        tab(page, "Disco"),
      ])
        expect(await touches(page, part), `${name} at ${width}`).toBe(false);
      // The tip is right below the tab, and the whole drawing is inside the window.
      const [phrase, arrow] = await drawn(page);
      const disco = await middleOf(tab(page, "Disco"));
      const tip = arrow.x - arrow.width / 2 + 33;
      expect(Math.abs(tip - disco.x)).toBeLessThan(1);
      const gap = arrow.y - arrow.height / 2 - (disco.y + disco.height / 2);
      expect(gap).toBeGreaterThan(0);
      expect(gap).toBeLessThan(12);
      const content = await middleOf(page.locator(".content"));
      expect(phrase.x - phrase.width / 2).toBeGreaterThan(
        content.x - content.width / 2,
      );
    }
  }
});

test("each arrow leaves once what it points to is used, and a reload does not bring it back", async ({
  page,
}) => {
  // The arrow of the calendar waits for these two, and has its own test.
  await page.addInitScript(() =>
    localStorage.setItem("gradear.hint.hour", "used"),
  );
  await pick(page);
  await expect(chalk(page)).toHaveCount(1);
  await tab(page, "Disco").click();
  // The second one takes the place of the first: never both.
  await expect(chalk(page)).toHaveCount(1);
  await expect(chalk(page)).toBeVisible();
  await tab(page, "Semana").click();
  await expect(chalk(page)).toHaveCount(0);
  await page.reload();
  await expect(tab(page, "Disco")).toBeVisible();
  await expect(chalk(page)).toHaveCount(0);

  await tab(page, "Disco").click();
  await expect(chalk(page)).toBeVisible();
  const before = await middleOf(page.getByTestId("disc"));
  await arm(page).click();
  await expect(chalk(page)).toBeHidden();
  // The record stays where it was, under the pointer.
  const after = await middleOf(page.getByTestId("disc"));
  expect(Math.abs(after.y - before.y)).toBeLessThan(1);
  await page.reload();
  await tab(page, "Disco").click();
  await expect(arm(page)).toBeVisible();
  await expect(chalk(page)).toHaveCount(0);
});

test("the tip of the second arrow follows the arm when the window changes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openRecord(page);
  for (const width of [1440, 1280, 1024, 768, 1160, 1600]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(chalk(page)).toBeVisible();
    const off = async () => {
      const [, arrow] = await drawn(page);
      const base = await middleOf(page.getByTestId("arm-base"));
      return Math.abs(arrow.x - arrow.width / 2 + 35 - base.x);
    };
    await expect.poll(off, `at ${width}`).toBeLessThan(1);
    const [, arrow] = await drawn(page);
    const disc = await middleOf(page.getByTestId("disc"));
    // The point is 8 px before the end of the drawing, and the arm starts where the record does.
    const gap = disc.y - disc.height / 2 - (arrow.y + arrow.height / 2 - 8);
    expect(gap).toBeGreaterThan(4);
    expect(gap).toBeLessThan(16);
  }
  await page.setViewportSize(PHONE);
  await expect(chalk(page)).toBeHidden();
});

test("the record of the menu has the arm and no arrow", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await openRecord(page, READY.replace("pronta", "semana"));
  await expect(arm(page)).toBeVisible();
  await expect(chalk(page)).toHaveCount(0);
});
