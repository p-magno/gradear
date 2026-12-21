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
test.beforeEach(async ({ page }) => {
  await page.goto("/#s=historico");
  await upload(page);
  const dialog = page.getByRole("dialog", { name: "Como foram as aulas?" });
  await expect(dialog).toContainText("INTRODUÇÃO A TESTES");
  await expect(dialog).toContainText("FULANO INVENTADO");
});
for (const consent of [false, true]) {
  test(`submits a questionnaire ${consent ? "with" : "without"} the course result`, async ({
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
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Responder" }).click();
    for (const { label, options } of QUESTIONS) {
      await dialog
        .getByRole("group", { name: label })
        .getByRole("radio", { name: options[0].label })
        .check();
    }
    if (consent) await dialog.getByRole("checkbox").check();
    await dialog.getByRole("button", { name: "Enviar" }).click();
    await expect(dialog.getByText("CODIGOINVENTADO123")).toBeVisible();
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
  });
}
test("remembers a permanent dismissal across uploads", async ({ page }) => {
  await page.getByRole("button", { name: "Não perguntar de novo" }).click();
  await page.reload();
  await page.getByRole("button", { name: /Apagar o histórico/ }).click();
  await upload(page);
  await expect(page.getByText(/1 disciplina cursada e/)).toBeVisible();
  await expect(page.getByRole("button", { name: "Responder" })).toHaveCount(0);
});
