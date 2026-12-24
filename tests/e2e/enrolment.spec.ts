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
  await expect(page.getByText("3 códigos e turmas copiados")).toBeVisible();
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
  for (let i = 0; i < 3; i++) {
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
  await page.reload();
  expect(await codes(page)).toEqual(after);
});

test("after the result, the granted section stays in every new schedule", async ({
  page,
}) => {
  await page.goto(READY);
  const [granted] = await codes(page);
  const [course, id] = granted.split(" · Turma ");
  await page.getByRole("checkbox").first().check();
  await page.getByRole("button", { name: "Montar o resto da grade" }).click();
  await expect(page).toHaveURL(/s=grades/);
  const list = page.getByRole("list", { name: "Melhores grades" });
  const schedules = list.getByRole("listitem").getByRole("button");
  const total = await schedules.count();
  expect(total).toBeGreaterThan(1);
  for (let i = 0; i < Math.min(total, 4); i++) {
    await expect(schedules.nth(i)).toContainText(new RegExp(` ${id}(?!\\d)`));
  }
  await schedules.nth(1).click();
  // The address carries the chosen schedule only after the click has been handled.
  await expect(page).toHaveURL(/s=semana/);
  await page.goto(page.url().replace(/s=\w+/, "s=pronta"));
  expect(await codes(page)).toContain(`${course} · Turma ${id}`);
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
  await expect(
    table.getByRole("row").filter({ hasText: "diferente" }),
  ).not.toHaveCount(0);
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
  await page.goto(page.url().replace(/s=\w+/, "s=pronta"));
  const sent = await codes(page);
  const link = page.url();

  const friend = await browser.newContext();
  const other = await friend.newPage();
  await other.goto("/#d=FGA0108&s=disciplinas");
  // Saved in this browser before the link arrives.
  await expect(other.getByRole("searchbox")).toBeVisible();
  await other.goto("about:blank");
  await other.goto(link);
  expect(await codes(other)).toEqual(sent);
  await friend.close();
});
