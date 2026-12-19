import { expect, test } from "@playwright/test";
import { makePdf } from "../fixtures/make-pdf";

// Every name and code below is invented, except the course codes of the sample offering.
const transcript = makePdf([
  [
    "Curso: ENGENHARIA DE TESTES/FCTE - BACHARELADO - DIURNO",
    "HISTÓRICO ESCOLAR",
    "ESTRUTURAS DE DADOS 1",
    "2031.1 FGA0146 60 02 96,0 MS APR",
    "FGA0313 REQUISITOS DE SOFTWARE 60 h",
    "FGA0108 MATEMATICA DISCRETA 2 60 h",
  ],
]);

test("reads a transcript PDF in the browser and uses it", async ({ page }) => {
  await page.goto("/#d=FGA0146");
  await page.getByRole("button", { name: "Histórico" }).click();
  await page.getByLabel(/Escolher o PDF/).setInputFiles({
    name: "historico.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(transcript),
  });
  await expect(
    page.getByText(/1 disciplina cursada e 2 obrigatórias pendentes/),
  ).toBeVisible();
  await page.getByRole("button", { name: /Adicionar 2 pendentes/ }).click();
  await page.getByRole("button", { name: "Disciplinas", exact: true }).click();
  await expect(page.getByText(/Já cursada: fica fora/)).toBeVisible();
  await expect(page.getByText(/grades possíveis/)).toBeVisible();
});
