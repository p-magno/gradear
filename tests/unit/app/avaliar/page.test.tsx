// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import Rate, { metadata } from "../../../../src/app/avaliar/page";
import { RateLink } from "../../../../src/app/questionnaire/rate-link";
import { QUESTIONS } from "../../../../src/questionnaire/questions";
import { loadAsked, saveAsked } from "../../../../src/questionnaire/state";

const data = {
  sample: true,
  offering: JSON.parse(readFileSync("data/sample/offering.json", "utf8")),
  catalog: JSON.parse(readFileSync("data/sample/catalog.json", "utf8")),
  reviews: [],
};
const CODE = "CODIGOINVENTADO123";
/** Never the real route: whatever is sent stops here. */
const send = vi.fn<(init: RequestInit) => Promise<Response>>();
const load = vi.fn<() => Promise<Response>>();

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE", "1");
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-03-01T12:00:00Z"));
  load.mockImplementation(async () => Response.json(data));
  send.mockImplementation(async () =>
    Response.json({ code: CODE }, { status: 201 }),
  );
  vi.stubGlobal("fetch", (url: string, init: RequestInit) =>
    url === "/api/questionnaire" ? send(init) : load(),
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

async function open(hash = "") {
  window.history.replaceState(null, "", `/avaliar${hash}`);
  render(<Rate />);
  await act(async () => undefined);
}
const click = (name: string | RegExp) =>
  fireEvent.click(screen.getByRole("button", { name }));
const search = () =>
  screen.queryByRole("searchbox", { name: "Busque pelo nome ou pelo código" });
const look = (value: string) =>
  fireEvent.change(search()!, { target: { value } });
const who = () => screen.getByLabelText<HTMLSelectElement>("Quem deu a aula?");
const when = () => screen.getByLabelText<HTMLSelectElement>("Em que período?");
const choose = (select: HTMLSelectElement, value: string) =>
  fireEvent.change(select, { target: { value } });
const texts = (select: HTMLSelectElement) =>
  [...select.options].map(({ text }) => text);
const START = "Responder as 10 perguntas";
function start() {
  choose(who(), "INÊS PRADO");
  choose(when(), "2026.1");
  click(START);
}
function answer() {
  for (const { options } of QUESTIONS) click(options[0].label);
}

describe("the open page", () => {
  it("does not exist while the questionnaire is off", () => {
    vi.stubEnv("NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE", undefined);
    expect(() => Rate()).toThrow(/404/);
  });

  it("says what it is for before anything is asked", async () => {
    await open();
    expect(metadata.title).toBe("Avaliar um docente · Gradear");
    expect(
      screen.getByRole("heading", { level: 1, name: "Avaliar um docente" }),
    ).toBeTruthy();
    expect(screen.getByText(/sem abrir o histórico/)).toBeTruthy();
    expect(screen.getByText(/três respostas ou mais/)).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Privacidade" }).getAttribute("href"),
    ).toBe("/privacidade");
    expect(screen.queryByRole("button", { name: START })).toBeNull();
  });

  it("says that it is loading, and when it could not", async () => {
    load.mockImplementation(async () => new Response(null, { status: 500 }));
    render(<Rate />);
    expect(screen.getByRole("status").textContent).toMatch(/Carregando/);
    await act(async () => undefined);
    expect(screen.getByRole("alert").textContent).toMatch(/recarregue/);
  });

  it("finds a course by name without accents, or by its code", async () => {
    await open();
    look("matematica");
    expect(
      screen.getByRole("button", { name: /Matemática Discreta 2/ }),
    ).toBeTruthy();
    look("mat0026");
    expect(screen.getByRole("button", { name: /Cálculo 2/ })).toBeTruthy();
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    look("nada disso");
    expect(screen.queryByRole("listitem")).toBeNull();
    expect(screen.getByRole("status").textContent).toBe(
      "Nenhuma disciplina com docente definido em 2027.1 tem esse nome ou código.",
    );
  });

  it("asks for a longer search instead of listing everything", async () => {
    await open();
    look("a");
    expect(screen.getAllByRole("listitem")).toHaveLength(8);
    expect(screen.getByRole("status").textContent).toBe(
      "Mais 4: escreva um pouco mais para achar.",
    );
  });

  it("leaves out a course with no professor named", async () => {
    const [first, ...others] = data.offering.courses;
    const sections = first.sections.map((section: object) => ({
      ...section,
      professors: [],
    }));
    load.mockImplementation(async () =>
      Response.json({
        ...data,
        offering: {
          ...data.offering,
          courses: [{ ...first, sections }, ...others],
        },
      }),
    );
    await open(`#disciplina=${first.code}&docente=LIA+NOGUEIRA`);
    look(first.code);
    expect(screen.queryByRole("listitem")).toBeNull();
  });

  it("offers each professor of the course once, and the terms that are over", async () => {
    await open();
    look("FGA0157");
    click(/Probabilidade/);
    expect(texts(who())).toEqual(["Escolha", "Caio Ferraz", "Tânia Rocha"]);
    expect(texts(when())).toEqual([
      "Escolha",
      "2026.2",
      "2026.1",
      "2025.2",
      "2025.1",
    ]);
    expect(who().required && when().required).toBe(true);
    expect(
      screen.getByText(/Só aparece quem tem turma em 2027\.1/),
    ).toBeTruthy();
  });

  it("takes the focus to each step, and back to the search on a change of course", async () => {
    await open();
    expect(document.activeElement).toBe(document.body);
    look("FGA0157");
    click(/Probabilidade/);
    expect(document.activeElement?.textContent).toMatch(/^Probabilidade/);
    click("Trocar de disciplina");
    expect(document.activeElement?.textContent).toBe("Qual foi a disciplina?");
    expect(search()).toBeTruthy();
  });

  it("opens on the class of the link, without taking the focus", async () => {
    await open("#disciplina=FGA0108&docente=IN%C3%8AS+PRADO");
    expect(who().value).toBe("INÊS PRADO");
    expect(when().value).toBe("2026.2");
    expect(document.activeElement).toBe(document.body);
  });

  it.each(["#disciplina=XYZ0001&docente=ANA", "#d=FGA0108", "#disciplina=%"])(
    "starts from the search with a link it does not know (%s)",
    async (hash) => {
      await open(hash);
      expect(search()).toBeTruthy();
    },
  );

  it("keeps the course of a link whose professor is not there", async () => {
    await open("#disciplina=FGA0108&docente=ANA");
    expect(who().value).toBe("");
  });

  it("asks the same questions and sends the answer marked, with no result", async () => {
    await open("#disciplina=FGA0108");
    start();
    const talk = screen.getByRole("dialog");
    expect(talk.textContent).toContain(
      "Matemática Discreta 2 · Inês Prado · 2026.1",
    );
    expect(document.activeElement?.id).toBe("talk-says");
    expect(screen.queryByLabelText("Quem deu a aula?")).toBeNull();
    answer();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(talk.textContent).toContain(
      "Vai para o Gradear: professor, disciplina, período, as suas respostas, o comentário e o aviso “sem histórico”. Não vai: nome, matrícula nem o histórico.",
    );
    expect(send).not.toHaveBeenCalled();
    click("Enviar");
    await act(async () => undefined);
    expect(screen.getByText(CODE)).toBeTruthy();
    expect(send).toHaveBeenCalledTimes(1);
    expect(JSON.parse(String(send.mock.calls[0][0].body))).toEqual({
      course: "FGA0108",
      professor: "INÊS PRADO",
      term: "2026.1",
      origin: "open",
      website: "",
      answers: Object.fromEntries(
        QUESTIONS.map(({ id, options }) => [id, options[0].value]),
      ),
    });
    expect(loadAsked().answered).toEqual(["FGA0108|INES PRADO"]);
  });

  it("takes one answer for each professor and course on this device", async () => {
    saveAsked({
      never: true,
      snoozed: [],
      answered: ["FGA0108|INES PRADO", "FGA0157|CAIO FERRAZ"],
    });
    await open("#disciplina=FGA0108&docente=IN%C3%8AS+PRADO");
    expect(who().value).toBe("");
    expect(
      [...who().options].map(({ text, disabled }) => [text, disabled]),
    ).toEqual([
      ["Escolha", false],
      ["Inês Prado (já avaliado neste aparelho)", true],
      ["Rui Sampaio", false],
    ]);
  });

  it("sends nothing when another tab already rated the pair, and closes it here", async () => {
    await open("#disciplina=FGA0108");
    start();
    answer();
    saveAsked({ never: false, snoozed: [], answered: ["FGA0108|INES PRADO"] });
    click("Enviar");
    await act(async () => undefined);
    expect(send).not.toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toMatch(
      /^Este docente já foi avaliado nesta disciplina neste aparelho/,
    );
    fireEvent.keyDown(document, { key: "Escape" });
    expect(who().value).toBe("");
    expect(texts(who())).toContain("Inês Prado (já avaliado neste aparelho)");
  });

  it("goes back to the search after an answer, with that pair closed", async () => {
    await open("#disciplina=FGA0108");
    start();
    answer();
    click("Enviar");
    await act(async () => undefined);
    click("Contar de outra disciplina");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement?.textContent).toBe("Qual foi a disciplina?");
    look("FGA0108");
    click(/Matemática Discreta 2/);
    expect(texts(who())).toContain("Inês Prado (já avaliado neste aparelho)");
  });

  it("ends with Terminar on the search too", async () => {
    await open("#disciplina=FGA0108");
    start();
    answer();
    click("Enviar");
    await act(async () => undefined);
    click("Terminar");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(search()).toBeTruthy();
  });

  it.each([
    ["Esc", () => fireEvent.keyDown(document, { key: "Escape" })],
    ["the way back", () => click("Escolher outra disciplina")],
  ])("keeps what was chosen when the talk is left by %s", async (_, leave) => {
    await open("#disciplina=FGA0108");
    start();
    leave();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect([who().value, when().value]).toEqual(["INÊS PRADO", "2026.1"]);
    expect(document.activeElement?.textContent).toMatch(/^Matemática/);
    expect(loadAsked()).toEqual({ never: false, snoozed: [], answered: [] });
  });
});

describe("the draft on the open page", () => {
  const RESUME = "Continuar de onde parei";
  const offer = () => screen.queryByRole("button", { name: RESUME });
  async function leaveHalfway() {
    await open("#disciplina=FGA0108");
    start();
    click(QUESTIONS[0].options[3].label);
    click(QUESTIONS[1].options[1].label);
    cleanup();
  }

  it("offers to go on after a reload, from the question that was left", async () => {
    await leaveHalfway();
    await open();
    expect(document.body.textContent).toContain(
      "Você começou a contar de Matemática Discreta 2, com Inês Prado, em 2026.1.",
    );
    click(RESUME);
    expect(screen.getByRole("dialog").textContent).toContain("3 de 10");
    for (const { options } of QUESTIONS.slice(2)) click(options[0].label);
    click("Enviar");
    await act(async () => undefined);
    const { term, answers, origin } = JSON.parse(
      String(send.mock.calls[0][0].body),
    );
    expect([term, origin]).toEqual(["2026.1", "open"]);
    expect(answers).toMatchObject({ teaching: 4, recommend: "no" });
    click("Terminar");
    expect(offer()).toBeNull();
    cleanup();
    await open();
    expect(offer()).toBeNull();
  });

  it("is erased when the student asks, and the search stays", async () => {
    await leaveHalfway();
    await open();
    click("Apagar rascunho");
    expect(offer()).toBeNull();
    expect(search()).toBeTruthy();
    cleanup();
    await open();
    expect(offer()).toBeNull();
  });

  it("is not offered once the class was rated on this device", async () => {
    await leaveHalfway();
    saveAsked({ never: false, snoozed: [], answered: ["FGA0108|INES PRADO"] });
    await open();
    expect(offer()).toBeNull();
  });

  it("is not offered for a class that is not in the data", async () => {
    await leaveHalfway();
    const [, ...others] = data.offering.courses.filter(
      ({ code }: { code: string }) => code !== "FGA0108",
    );
    load.mockImplementation(async () =>
      Response.json({
        ...data,
        offering: { ...data.offering, courses: others },
      }),
    );
    await open();
    expect(offer()).toBeNull();
  });
});

describe("the link to the open page", () => {
  const link = () => screen.queryByRole("link");
  it("carries the class after the #, which never reaches the server", () => {
    render(<RateLink course="FGA0108" professor="INÊS PRADO" />);
    expect(link()?.textContent).toBe("Já teve aula? Avalie Inês Prado");
    const url = new URL(link()!.getAttribute("href")!, "https://example.org");
    expect([url.pathname, url.search]).toEqual(["/avaliar", ""]);
    expect([...new URLSearchParams(url.hash.slice(1))]).toEqual([
      ["disciplina", "FGA0108"],
      ["docente", "INÊS PRADO"],
    ]);
  });
  it("asks for the first one when nobody rated the professor", () => {
    render(<RateLink course="FGA0108" professor="INÊS PRADO" first />);
    expect(link()?.textContent).toBe(
      "Seja a primeira pessoa a avaliar Inês Prado",
    );
  });
  it("is not there while the questionnaire is off", () => {
    vi.stubEnv("NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE", undefined);
    render(<RateLink course="FGA0108" professor="INÊS PRADO" />);
    expect(link()).toBeNull();
  });
});
