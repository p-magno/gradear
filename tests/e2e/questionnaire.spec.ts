import { expect, test, type Page } from "@playwright/test";
import { currentTerm } from "../../src/questionnaire/eligible";
import { QUESTIONS } from "../../src/questionnaire/questions";
import { makePdf } from "../fixtures/make-pdf";

const transcript = makePdf([
  [
    "Curso: CURSO DE TESTES - BACHARELADO",
    "HISTÓRICO ESCOLAR",
    `${currentTerm(new Date())} INTRODUÇÃO A TESTES`,
    "Dr. FULANO INVENTADO (60h)",
    "09 APRTST0001 60 96,0 MS",
  ],
]);
async function upload(page: Page) {
  await page.getByLabel(/Abrir PDF/).setInputFiles({
    name: "historico.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(transcript),
  });
}
const HELLO = /quase ninguém avaliou/;
async function openWeek(page: Page) {
  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("button", { name: "Semana", exact: true })
    .click();
}
test.beforeEach(async ({ page }) => {
  await page.goto("/#d=FGA0146&s=historico");
  await upload(page);
  await expect(page.getByText(/1 disciplina cursada e/)).toBeVisible();
});
for (const consent of [false, true]) {
  test(`talks its way to an answer ${consent ? "with" : "without"} the course result`, async ({
    page,
  }) => {
    let body: unknown;
    await page.route("**/api/questionnaire", async (route) => {
      body = route.request().postDataJSON();
      await route.fulfill({
        status: 201,
        json: { code: "CODIGOINVENTADO123" },
      });
    });
    await openWeek(page);
    const talk = page.getByRole("dialog");
    await expect(talk).toHaveAccessibleName(HELLO);
    // It is not a wall: the week behind it still answers.
    await page.getByRole("button", { name: "Tabela", exact: true }).click();
    await talk.getByRole("button", { name: "Claro, vamos lá!" }).click();
    await expect(talk).toContainText("Fulano Inventado");
    // The digits are not shortcuts now, and no answer is lost on another screen.
    await page.keyboard.press("1");
    await expect(page).toHaveURL(/s=semana/);
    for (const { options } of QUESTIONS) {
      await talk
        .getByRole("button", { name: options[0].label, exact: true })
        .click();
    }
    const box = talk.getByRole("checkbox");
    await expect(box).not.toBeChecked();
    if (consent) await box.check();
    await talk.getByRole("button", { name: "Enviar" }).click();
    await expect(talk.getByText("CODIGOINVENTADO123")).toBeVisible();
    expect(body).toMatchObject({
      course: "TST0001",
      professor: "FULANO INVENTADO",
    });
    if (consent)
      expect(body).toHaveProperty("result", {
        status: "approved",
        mention: "MS",
      });
    else expect(body).not.toHaveProperty("result");
    await talk.getByRole("button", { name: "Terminar" }).click();
    await expect(talk).toHaveCount(0);
  });
}
test("a look at another screen keeps the answers, and the end is the end", async ({
  page,
}) => {
  await openWeek(page);
  const talk = page.getByRole("dialog");
  await talk.getByRole("button", { name: "Claro, vamos lá!" }).click();
  await talk.getByRole("button", { name: "4", exact: true }).click();
  await expect(talk).toContainText("2 de 10");
  await page
    .getByRole("navigation", { name: "Principal" })
    .getByRole("button", { name: "Pesos" })
    .click();
  await expect(talk).toContainText("2 de 10");
  await page.keyboard.press("Escape");
  await expect(talk).toHaveCount(0);
  await openWeek(page);
  await page.waitForTimeout(2000);
  await expect(talk).toHaveCount(0);
});
test("remembers a permanent dismissal across uploads", async ({ page }) => {
  await openWeek(page);
  await page.getByRole("button", { name: "Não perguntar de novo" }).click();
  await page.goto("/#d=FGA0146&s=historico");
  await page.reload();
  await page.getByRole("button", { name: /Apagar o histórico/ }).click();
  await upload(page);
  await expect(page.getByText(/1 disciplina cursada e/)).toBeVisible();
  await openWeek(page);
  await page.waitForTimeout(2000);
  await expect(page.getByRole("dialog")).toHaveCount(0);
});
