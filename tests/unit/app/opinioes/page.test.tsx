// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CORRECTION_URL } from "../../../../src/app/footer";
import Opinions, { metadata } from "../../../../src/app/opinioes/page";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("the page of the opinions", () => {
  it("names the five sources", () => {
    render(<Opinions />);
    expect(
      [...document.querySelectorAll("dt")].map((dt) => dt.textContent),
    ).toEqual([
      "UnDb",
      "AvaliaUnB",
      "Planilha de avaliações do @UnBGeral",
      "Grupos de WhatsApp de estudantes",
      "Perguntas do próprio Gradear",
    ]);
    expect(metadata.title).toMatch(/De onde vêm as opiniões/);
  });

  it("says what each source is, and nothing about who authorised it", () => {
    render(<Opinions />);
    expect(document.body.textContent).not.toMatch(/autoriza|permiss/i);
  });

  it("says how they become a rating, and that no rating counts against nobody", () => {
    render(<Opinions />);
    expect(screen.getByText(/a partir de três respostas/)).toBeTruthy();
    expect(screen.getByText(/nunca perde pontos/)).toBeTruthy();
    expect(screen.getByText(/reescritos por IA/)).toBeTruthy();
  });

  it("says when a course is hard, and which pass rates stay out of the score", () => {
    render(<Opinions />);
    const rule = screen.getByText(/^Em “Dificuldade equilibrada”/).textContent;
    expect(rule).toMatch(/opinião média passa de 60%/);
    expect(rule).toMatch(/menos de 60% passaram/);
    expect(rule).toMatch(/pelo menos 30 estudantes/);
    expect(rule).toMatch(/Basta uma das duas/);
    expect(rule).toMatch(/sem contar os trancamentos/);
    expect(
      screen.getByText(/taxa de um docente e a provisória/).textContent,
    ).toMatch(/não mudam a nota da grade/);
  });

  it("says what the count of a comment means, without promising different people", () => {
    render(<Opinions />);
    const rule = screen.getByText(/quantos relatos/);
    expect(rule.textContent).toMatch(/podem ser da mesma pessoa/);
    expect(document.body.textContent).not.toMatch(/sem número/);
  });

  it("says which sentence is made of closed answers, with no AI and no approval", () => {
    render(<Opinions />);
    const rule = screen.getByText(/só aparecem depois de aprovados/);
    expect(rule.textContent).toMatch(
      /Quando não há nenhum, uma frase de palavras fixas conta as respostas fechadas da planilha, sem IA e sem aprovação uma a uma\.$/,
    );
    expect(document.body.textContent).toContain(
      "Com menos, o site diz só quantas avaliações há.",
    );
    expect(document.body.textContent).not.toMatch(/ainda é pouco/);
  });

  it("says which opinions follow the professor to other courses, and which do not", () => {
    render(<Opinions />);
    const rule = screen.getByText(/pode ter vindo de outra matéria/);
    expect(rule.textContent).toMatch(/^Na planilha e nos grupos/);
    expect(rule.textContent).toMatch(
      /No UnDb, no AvaliaUnB e nas perguntas do Gradear, ela fica só na disciplina avaliada\.$/,
    );
  });

  it("says who may answer the questions of Gradear, and that nobody checks it", () => {
    render(<Opinions />);
    const rule = screen.getByText(/qualquer pessoa pode responder/);
    expect(rule.textContent).toBe(
      "Nas perguntas do Gradear, qualquer pessoa pode responder, com ou sem abrir o histórico, e cada resposta vale o mesmo. O site diz quantas vieram sem histórico e não tem como conferir quem cursou a disciplina.",
    );
    expect(document.body.textContent).not.toMatch(
      /Respostas de quem abriu o histórico aqui e quis/,
    );
  });

  it("leads to the open page only while the questionnaire is on", () => {
    const link = () => screen.queryByRole("link", { name: "Avalie aqui" });
    render(<Opinions />);
    expect(link()).toBeNull();
    cleanup();
    vi.stubEnv("NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE", "1");
    render(<Opinions />);
    expect(link()?.getAttribute("href")).toBe("/avaliar");
    expect(screen.getByRole("link", { name: /UnDb/ })).toBeTruthy();
  });

  it("leads back, to review on the source and to ask for a correction", () => {
    render(<Opinions />);
    const href = (name: string | RegExp) =>
      screen.getByRole("link", { name }).getAttribute("href");
    expect(href("← Voltar para as grades")).toBe("/");
    expect(href("AvaliaUnB")).toBe("https://avaliaunb.com.br");
    expect(href("Avalie no UnDb")).toBe("https://undb.app.br");
    expect(href("peça a correção")).toBe(CORRECTION_URL);
  });
});
