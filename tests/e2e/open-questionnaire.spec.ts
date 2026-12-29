import { expect, test, type Page } from "@playwright/test";
import { QUESTIONS } from "../../src/questionnaire/questions";

/** No answer of a test may leave the browser. */
async function inbox(page: Page) {
  const sent: unknown[] = [];
  await page.route("**/api/questionnaire", async (route) => {
    sent.push(route.request().postDataJSON());
    await route.fulfill({ status: 201, json: { code: "CODIGOINVENTADO123" } });
  });
  return sent;
}

test("rates a professor from the page of the opinions, on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 740 });
  const sent = await inbox(page);
  await page.goto("/opinioes");
  await page.getByRole("link", { name: "Avalie aqui" }).click();
  await expect(page).toHaveURL(/\/avaliar$/);
  await page.getByRole("searchbox").fill("calculo 2");
  await page.getByRole("button", { name: /Cálculo 2/ }).click();
  await expect(page.getByRole("heading", { name: /Cálculo 2/ })).toBeFocused();
  // The newest term comes chosen; nothing starts before the professor is.
  await expect(page.getByLabel("Em que período?")).not.toHaveValue("");
  const start = page.getByRole("button", { name: "Responder as 10 perguntas" });
  await start.click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByLabel("Quem deu a aula?").selectOption("Saulo Reis");
  await page.getByLabel("Em que período?").selectOption({ index: 1 });
  const wide = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(wide).toBe(false);
  await start.click();
  const talk = page.getByRole("dialog");
  for (const { options } of QUESTIONS)
    await talk
      .getByRole("button", { name: options[0].label, exact: true })
      .click();
  await expect(talk.getByRole("checkbox")).toHaveCount(0);
  await expect(talk).toContainText("o aviso “sem histórico”");
  await talk.getByRole("button", { name: "Enviar" }).click();
  await expect(talk.getByText("CODIGOINVENTADO123")).toBeVisible();
  expect(sent).toHaveLength(1);
  expect(sent[0]).toMatchObject({
    course: "MAT0026",
    professor: "SAULO REIS",
    origin: "open",
  });
  expect(sent[0]).not.toHaveProperty("result");
  await talk.getByRole("button", { name: "Terminar" }).click();

  // The device remembers, also after the page is opened again.
  await page.goto("/avaliar#disciplina=MAT0026&docente=SAULO+REIS");
  await page.reload();
  await expect(page.getByLabel("Quem deu a aula?")).toHaveValue("");
  await expect(
    page.getByRole("option", { name: /Saulo Reis \(já avaliado/ }),
  ).toBeDisabled();
});

test("goes from a professor with no rating to the page and back to the week", async ({
  page,
}) => {
  const sent = await inbox(page);
  await page.goto("/#d=FGA0313&f=FGA0313-02&s=semana");
  const link = page
    .getByRole("link", { name: "Seja a primeira pessoa a avaliar Dora Lima" })
    .first();
  await link.click();
  await expect(page.getByLabel("Quem deu a aula?")).toHaveValue("DORA LIMA");
  await expect(
    page.getByRole("heading", { level: 1, name: "Avaliar um docente" }),
  ).toBeInViewport();
  await page.goBack();
  await expect(page).toHaveURL(/#d=FGA0313.*s=semana/);
  await expect(link).toBeVisible();
  expect(sent).toHaveLength(0);
});

test("goes on from the draft after the page is loaded again", async ({
  page,
}) => {
  const sent = await inbox(page);
  await page.goto("/avaliar#disciplina=MAT0026&docente=SAULO+REIS");
  await page.getByRole("button", { name: "Responder as 10 perguntas" }).click();
  const talk = page.getByRole("dialog");
  await talk.getByRole("button", { name: "5", exact: true }).click();
  await expect(talk).toContainText("2 de 10");
  await page.goto("/avaliar");
  await page.reload();
  await page.getByRole("button", { name: "Continuar de onde parei" }).click();
  await expect(talk).toContainText("2 de 10");
  expect(sent).toHaveLength(0);
});

test("answers with the keyboard alone", async ({ page }) => {
  const sent = await inbox(page);
  await page.goto("/avaliar#disciplina=FGA0146&docente=OTTO+BRAGA");
  // Typing picks the first period on every system. The arrow key only changes a
  // closed list on Linux and Windows; on macOS it opens the native menu.
  await page.getByLabel("Em que período?").focus();
  await page.keyboard.press("2");
  await expect(page.getByLabel("Em que período?")).not.toHaveValue("");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  const talk = page.getByRole("dialog");
  for (let at = 1; at <= QUESTIONS.length; at += 1) {
    await expect(talk).toContainText(`${at} de ${QUESTIONS.length}`);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
  }
  await talk.getByLabel("Comentário").fill("Aulas inventadas.");
  await page.keyboard.press("Tab");
  await page.keyboard.press("Enter");
  await expect(talk.getByText("CODIGOINVENTADO123")).toBeVisible();
  expect(sent[0]).toMatchObject({ professor: "OTTO BRAGA", origin: "open" });
});
