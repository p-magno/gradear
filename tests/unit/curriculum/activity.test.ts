import { describe, expect, it } from "vitest";
import { isActivity } from "../../../src/curriculum/activity";

describe("isActivity", () => {
  it.each([
    "TRABALHO DE CONCLUSÃO DE CURSO 1",
    "Trabalho de conclusao de curso 2",
    "TRABALHOS DE CONCLUSÃO",
    "TCC 1",
    "ESTÁGIO SUPERVISIONADO",
    "Estagio Supervisionado 2",
    "Projeto Final de Curso",
    "PROJETO DE GRADUAÇÃO 1",
    "Trabalho Final",
    "Monografia",
    "ATIVIDADES COMPLEMENTARES",
    "Atividade de Extensão 3",
    "Diplomação em Música",
  ])("takes %s for an activity", (name) => {
    expect(isActivity(name)).toBe(true);
  });

  it.each([
    "CÁLCULO 1",
    "PROJETO INTEGRADOR DE ENGENHARIA 1",
    "PROJETO DE ALGORITMOS",
    "HIGIENE E SEGURANÇA DO TRABALHO",
    "TRABALHO EM EQUIPE",
    "ATIVIDADE FÍSICA E SAÚDE",
    "EXTENSÃO RURAL",
    "MATEMÁTICA DISCRETA 2",
    "",
  ])("takes %s for a course with a class", (name) => {
    expect(isActivity(name)).toBe(false);
  });
});
