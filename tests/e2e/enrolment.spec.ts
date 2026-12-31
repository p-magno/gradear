import { expect, type Page, test } from "@playwright/test";

// What the student does with the schedule once it is chosen, on the invented sample offering.
const WANTED = "FGA0146,FGA0157,FGA0313";
const READY = `/#d=${WANTED}&s=pronta`;

/** The "CODE · Turma N" lines of the open schedule, as SIGAA asks for them. */
async function codes(page: Page) {
  const rows = page.getByRole("region", { name: "Códigos do SIGAA" });
  await expect(rows.getByRole("listitem")).toHaveCount(3);
  return rows.getByRole("listitem").locator("b").allInnerTexts();
}

test("copies to the clipboard exactly the codes shown for SIGAA", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await page.goto(READY);
  const shown = await codes(page);
  await page.getByRole("button", { name: "Copiar os 3 códigos" }).click();
  await expect(page.getByText("Copiado! Agora é no SIGAA.")).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    shown.join("\n"),
  );
});

test("plan B swaps only the full section, and the swap survives a reload", async ({
  page,
}) => {
  await page.goto(READY);
  const before = await codes(page);
  const swap = page.getByRole("button", { name: /^Trocar para a turma/ });
  const asks = page.getByRole("button", { name: /^Plano B para/ });
  // Not every section has a stand-in: ask until one does.
  let course = "";
  for (let i = 0; i < 3; i++) {
    const label = await asks.nth(i).getAttribute("aria-label");
    course = label!.replace("Plano B para ", "");
    await asks.nth(i).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    if (await swap.count()) break;
  }
  const section = (await swap.innerText()).replace(/\D/g, "");
  const out = await page
    .getByRole("dialog")
    .getByText(/^Sai a turma/)
    .innerText();
  const leaving = /Sai a turma (\S+)/.exec(out)![1];
  await swap.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const after = await codes(page);
  const changed = after.filter((line) => !before.includes(line));
  expect(changed).toHaveLength(1);
  expect(changed[0]).toMatch(new RegExp(`Turma ${section}$`));
  expect(before).toContain(changed[0].replace(/Turma .*/, `Turma ${leaving}`));
  const row = page
    .getByRole("region", { name: "Códigos do SIGAA" })
    .getByRole("listitem")
    .filter({ hasText: changed[0] });
  await expect(row.getByText(course, { exact: true })).toBeVisible();
  await page.reload();
  expect(await codes(page)).toEqual(after);
});

/** How much taller than the screen the page is, once the entrance of the screen is over. */
const pageBeyondScreen = (page: Page) =>
  page.evaluate(async () => {
    await Promise.all(
      document
        .getAnimations()
        .filter((a) => (a as CSSAnimation).animationName === "arrive")
        .map((a) => a.finished),
    );
    return document.documentElement.scrollHeight - window.innerHeight;
  });

test("celebrates when the last granted section is marked, and only until one is unmarked", async ({
  page,
}) => {
  await page.goto(READY);
  const granted = page.getByRole("region", { name: "Saiu o resultado?" });
  const cheers = granted.getByText("PEGOU TUDO!", { exact: true });
  const boxes = granted.getByRole("checkbox");
  await expect(boxes).toHaveCount(3);
  // Only the window scrolls: words hidden at its end must not make the page taller.
  expect(await pageBeyondScreen(page)).toBe(0);
  await boxes.nth(0).check();
  await boxes.nth(1).check();
  await expect(cheers).toHaveCount(0);
  await boxes.nth(2).check();
  await expect(cheers).toBeVisible();
  await expect(granted.getByRole("status")).toHaveText(/Pegou tudo!$/);
  await expect(boxes.nth(2)).toBeFocused();
  expect(await pageBeyondScreen(page)).toBe(0);
  await boxes.nth(1).uncheck();
  await expect(cheers).toHaveCount(0);
});

test("after the result, the granted section stays in every new schedule", async ({
  page,
}) => {
  await page.goto(`/#d=${WANTED}&s=grades`);
  const found = page.getByRole("status").filter({ hasText: /grades? possíve/ });
  const everySchedule = await found.innerText();
  await page.goto(READY);
  const [granted] = await codes(page);
  const [, id] = granted.split(" · Turma ");
  const name = await page
    .getByRole("region", { name: "Códigos do SIGAA" })
    .getByRole("listitem")
    .filter({ hasText: granted })
    .locator("b + span")
    .innerText();
  await page.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: "Montar o resto da grade" }).click();
  await expect(page).toHaveURL(/s=grades/);
  // The old list stays on screen during the search: the new count says it has finished.
  await expect(found).not.toHaveText(everySchedule);
  const list = page.getByRole("list", { name: "Melhores grades" });
  const schedules = list.getByRole("listitem").getByRole("button");
  async function expectGrantedInAll() {
    const total = await schedules.count();
    expect(total).toBeGreaterThan(1);
    for (let i = 0; i < total; i++) {
      await expect(schedules.nth(i).getByTitle(name)).toHaveText(
        new RegExp(` ${id}$`),
      );
    }
  }
  const pinnedCount = await found.innerText();
  await expectGrantedInAll();
  await page.reload();
  await expect(found).toHaveText(pinnedCount);
  await expectGrantedInAll();
});

test("compares two schedules side by side and marks what differs", async ({
  page,
}) => {
  await page.goto(`/#d=${WANTED}&s=grades`);
  const boxes = page.getByRole("checkbox", { name: "Comparar" });
  await boxes.nth(0).check();
  await expect(
    page.getByText("Marque mais uma grade para comparar."),
  ).toBeVisible();
  await boxes.nth(1).check();
  await page.getByRole("button", { name: "Comparar grades" }).click();
  const screen = page.getByRole("main", { name: "Comparar 2 grades" });
  const table = screen.getByRole("table", { name: "Turmas" });
  for (const name of ["Grade 1", "Grade 2"])
    await expect(table.getByRole("columnheader", { name })).toBeVisible();
  const rows = await table.locator("tbody tr").evaluateAll((lines) =>
    lines.map((line) => ({
      // The first node of a cell is its value; the mark for screen readers comes after.
      cells: [...line.querySelectorAll("td")].map(
        (cell) => cell.firstChild?.textContent,
      ),
      marked: line.textContent!.includes("diferente"),
    })),
  );
  for (const { cells, marked } of rows)
    expect({ cells, marked }).toEqual({
      cells,
      marked: new Set(cells).size > 1,
    });
  expect(new Set(rows.map(({ marked }) => marked))).toEqual(
    new Set([true, false]),
  );
});

test("a shared link opens as it was sent, over the choices already saved", async ({
  page,
  browser,
}) => {
  await page.goto(`/#d=${WANTED}&s=grades`);
  await page
    .getByRole("list", { name: "Melhores grades" })
    .getByRole("listitem")
    .nth(1)
    .getByRole("button")
    .click();
  // The address carries the chosen schedule only after the click has been handled.
  await expect(page).toHaveURL(/s=semana/);
  // A fresh load: after a click, Next's router may write the old address back over a new "#".
  const ready = page.url().replace(/s=\w+/, "s=pronta");
  await page.goto("about:blank");
  await page.goto(ready);
  const sent = await codes(page);
  const link = page.url();

  const friend = await browser.newContext();
  try {
    const other = await friend.newPage();
    await other.goto("/#s=disciplinas");
    await other.getByRole("searchbox").fill("FGA0108");
    await other.getByRole("button", { name: /^FGA0108/ }).click();
    await expect
      .poll(() => other.evaluate(() => localStorage.getItem("gradear.choices")))
      .toContain("d=FGA0108");
    await other.goto("about:blank");
    await other.goto(link);
    expect(await codes(other)).toEqual(sent);
  } finally {
    await friend.close();
  }
});
