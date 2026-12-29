// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { act } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CORRECTION_URL } from "../../../../src/app/footer";
import Opinions, { metadata } from "../../../../src/app/opinioes/page";

const load = vi.fn<() => Promise<Response>>();
beforeEach(() => {
  load.mockReturnValue(new Promise(() => undefined));
  vi.stubGlobal("fetch", load);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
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

  describe("the last reading of each source", () => {
    const file = (source: string, collectedAt: unknown, reviews: object[]) => ({
      schemaVersion: 1,
      source,
      collectedAt,
      reviews,
    });
    const one = {
      course: "TST0001",
      professor: "ANA INVENTADA",
      count: 1,
      teaching: null,
      recommend: null,
      difficulty: null,
    };
    const offering = JSON.parse(
      readFileSync("data/sample/offering.json", "utf8"),
    );
    const catalog = JSON.parse(
      readFileSync("data/sample/catalog.json", "utf8"),
    );
    async function read(reviews: object[]) {
      load.mockImplementation(async () =>
        Response.json({ sample: true, offering, catalog, reviews }),
      );
      render(<Opinions />);
      await act(async () => undefined);
      return [...document.querySelectorAll("dl > div")].map(
        (source) => /Última leitura: (\S+)\.$/.exec(source.textContent)?.[1],
      );
    }

    it("is told beside the source, also when it brought nothing", async () => {
      expect(
        await read([
          file("spreadsheet", "2026-12-27", [one]),
          file("undb", "2026-12-23", [one]),
          file("groups", "2026-12-24", [one]),
          file("questionnaire", "2027-01-03", []),
        ]),
      ).toEqual([
        "23/12/2026",
        undefined,
        "27/12/2026",
        "24/12/2026",
        "03/01/2027",
      ]);
    });

    it("is not told for groups that came empty: the round had no permission to read them", async () => {
      expect((await read([file("groups", "2026-12-27", [])]))[3]).toBe(
        undefined,
      );
    });

    it("is not told for a date nobody can read", async () => {
      expect((await read([file("undb", "ontem", [one])]))[0]).toBe(undefined);
    });

    it("stays out while the data load, or when they do not come", async () => {
      render(<Opinions />);
      expect(document.body.textContent).not.toContain("Última leitura");
      cleanup();
      load.mockImplementation(async () => new Response(null, { status: 500 }));
      render(<Opinions />);
      await act(async () => undefined);
      expect(document.body.textContent).not.toContain("Última leitura");
      expect(document.querySelectorAll("dt")).toHaveLength(5);
    });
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
