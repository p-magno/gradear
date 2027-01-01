// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import * as blocked from "../../../../src/planner/blocked";
import { TOUCH_THE_HOUR } from "../../../../src/app/chalk/phrases";
import { always, course, open } from "../../../fixtures/open-planner";

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const hidden = (name: string | RegExp) =>
  screen.queryByRole("button", { name });
const said = () => screen.getByRole("main").textContent ?? "";
const param = (name: string) =>
  new URLSearchParams(window.location.hash.slice(1)).get(name);
/** As the device keeps the hours, before the page opens. */
const block = (times: string) =>
  localStorage.setItem(
    "gradear.blocked",
    JSON.stringify(parseMeetingTimes(times).week),
  );
/** Touches the hour and one of the buttons of the bar. */
async function mark(hour: string | RegExp, as: string) {
  fireEvent.click(button(hour));
  fireEvent.click(button(as));
  await act(async () => undefined);
}
const press = async (name: string | RegExp) => {
  fireEvent.click(button(name));
  await act(async () => undefined);
};
const classes = () =>
  screen
    .getAllByTestId("class")
    .map((drawn) => drawn.getAttribute("aria-label")!.split(",").slice(0, 2))
    .map((words) => words.join(","));

/** jsdom does not open dialogs by itself. */
beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function () {
    this.setAttribute("open", "");
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

const CALC = course("MAT0025", "Cálculo 1", ["24M12", "35M12", "24T23"]);
const PROG = course("FGA0100", "Programação", ["24M12", "6M34"]);
const both = [CALC, PROG];
const WEEK = "d=MAT0025,FGA0100&s=semana";

describe("an hour marked “Não posso”", () => {
  it("moves focus through the marks in the table and back to its tab", async () => {
    block("2M1 3M1");
    await open(both, `${WEEK}&e=0.0.1.0.0.0`);
    await press("Tabela");
    for (const [remove, next] of [
      ["Liberar Segunda 08:00–08:55", "Liberar Terça 08:00–08:55"],
      ["Liberar Terça 08:00–08:55", "Deixar de evitar Quarta 08:00"],
      ["Deixar de evitar Quarta 08:00", "Tabela"],
    ]) {
      button(remove).focus();
      await press(remove);
      expect(document.activeElement === button(next)).toBe(true);
    }
  });
  it("takes out the sections with a class there, and says how many", async () => {
    await open(both, "d=MAT0025,FGA0100&s=semana&a=MAT0025-02.FGA0100-02");
    expect(said()).toContain("5 grades possíveis");
    await mark("Segunda 08:00", "Não posso");
    expect(said()).toContain("2 grades possíveis");
    expect(
      screen.getByText("“Não posso” tirou 2 turmas da busca.").role ??
        screen
          .getByText("“Não posso” tirou 2 turmas da busca.")
          .getAttribute("role"),
    ).toBe("status");
    // The open one has no class there: nothing to warn about.
    expect(screen.queryByText(/Esta grade tem aula em/)).toBeNull();
    await mark("Segunda 08:00, não posso", "Limpar");
    expect(said()).toContain("5 grades possíveis");
    expect(said()).toContain("Nenhuma turma fora da busca por horário.");
  });
  it("counts only what leaves because of it: not another campus, nor another course", async () => {
    await open(
      [
        course("MAT0025", "Cálculo 1", ["2M1", "2M1@darcy-ribeiro", "3M1"]),
        course("FGA0200", "Fora da lista", ["2M1"]),
      ],
      "d=MAT0025&c=gama&s=semana&a=MAT0025-03",
    );
    await mark("Segunda 08:00", "Não posso");
    expect(said()).toContain("“Não posso” tirou 1 turma da busca.");
    await mark("Sexta 08:00", "Não posso");
    expect(said()).toContain("“Não posso” tirou 1 turma da busca.");
    await press("Liberar Segunda 08:00–08:55");
    expect(said()).toContain("“Não posso” não tirou nenhuma turma da busca.");
  });
  it("stays on the device: not in the address, which keeps “evitar”", async () => {
    await open(both, `${WEEK}&e=1.0.0.0.0.0`);
    const before = param("e");
    await mark("Sexta 08:00", "Não posso");
    expect(param("e")).toBe(before);
    expect(localStorage.getItem("gradear.blocked")).toBe("[0,0,0,0,1,0]");
    expect(window.location.hash).not.toMatch(/bloq|posso|&n=/);
    expect(button("Segunda 08:00, evitar")).toBeTruthy();
  });
  it("has one mark at a time: each one takes the place of the other", async () => {
    await open(both, `${WEEK}&e=1.0.0.0.0.0`);
    await mark("Segunda 08:00, evitar", "Não posso");
    expect(param("e")).toBeNull();
    expect(localStorage.getItem("gradear.blocked")).toBe("[1,0,0,0,0,0]");
    await mark("Segunda 08:00, não posso", "Evitar");
    expect(param("e")).toBe("1.0.0.0.0.0");
    expect(localStorage.getItem("gradear.blocked")).toBeNull();
    expect(button("Segunda 08:00, evitar")).toBeTruthy();
  });
  it("wins over “evitar” of a link, and gives it back when it goes", async () => {
    block("2M1");
    await open(both, `${WEEK}&e=3.0.0.0.0.0`);
    expect(button("Segunda 08:00, não posso")).toBeTruthy();
    expect(button("Segunda 08:55, evitar")).toBeTruthy();
    expect(param("e")).toBe("3.0.0.0.0.0");
    await mark("Sexta 08:00", "Não posso");
    expect(param("e")).toBe("3.0.0.0.0.0");
  });
  it("is still there in the next visit, and a damaged one is ignored", async () => {
    block("24M12");
    await open(both, WEEK);
    expect(said()).toContain("2 grades possíveis");
    cleanup();
    localStorage.setItem("gradear.blocked", '{"week":"all"}');
    await open(both, WEEK);
    expect(said()).toContain("5 grades possíveis");
  });
});

describe("the arrow in chalk on the calendar", () => {
  const arrow = () =>
    screen
      .queryAllByTestId("chalk-arrow")
      .map((drawn) => drawn.querySelector("path")?.getAttribute("d"));

  it("shows in the week of the menu until an hour is touched", async () => {
    await open(both, WEEK);
    expect(arrow()).toEqual([TOUCH_THE_HOUR.outline]);
    await press("Segunda 10:00");
    cleanup();
    await open(both, WEEK);
    expect(arrow()).toEqual([]);
  });
});

describe("the schedule on the screen with a class in the marked hour", () => {
  it("stays, even when nobody had chosen it, and offers another", async () => {
    await open([CALC], "d=MAT0025&s=semana&a=MAT0025-01");
    await mark("Segunda 08:00, Cálculo 1", "Não posso");
    expect(classes()).toEqual([
      "Cálculo 1, Segunda 08:00–09:50",
      "Cálculo 1, Quarta 08:00–09:50",
    ]);
    expect(screen.getByRole("alert").textContent).toBe(
      "Esta grade tem aula em seg 08:00–08:55, e você marcou que não pode.",
    );
    await press("Ver outra · 2 grades");
    expect(screen.queryByText(/Esta grade tem aula em/)).toBeNull();
    expect(classes()[0]).not.toContain("Segunda 08:00");
    expect(document.activeElement?.id).toBe("panel-title");
    cleanup();
    localStorage.clear();
    await open([CALC], "d=MAT0025&s=semana");
    const [first] = classes();
    const day = first.split(", ")[1].split(" ");
    await mark(
      new RegExp(`^${day[0]} ${day[1].slice(0, 5)}, Cálculo 1$`),
      "Não posso",
    );
    expect(classes()[0]).toBe(first);
    expect(param("a")).toMatch(/^MAT0025-/);
  });
  it("tells the hour to free when no other fits, with one touch", async () => {
    await open(
      [course("MAT0025", "Cálculo 1", ["24M12"])],
      "d=MAT0025&s=semana&a=MAT0025-01",
    );
    await mark("Segunda 08:55, Cálculo 1", "Não posso");
    expect(said()).toContain(
      "Nenhuma outra cabe nos horários em que você pode. Para ter grade, libere:",
    );
    expect(hidden(/Ver outra/)).toBeNull();
    // The panel says it once, and not again above the calendar.
    expect(
      screen.getAllByRole("button", { name: /^Liberar seg/ }),
    ).toHaveLength(1);
    await press("Liberar seg 08:55–09:50 (1 grade)");
    expect(screen.queryByText(/Esta grade tem aula em/)).toBeNull();
    expect(localStorage.getItem("gradear.blocked")).toBeNull();
  });
  it("opens a link with the notice, and does not touch the marks nor the link", async () => {
    block("2M1");
    const link = "d=MAT0025&c=gama&s=semana&a=MAT0025-01";
    await open([CALC], link);
    expect(classes()[0]).toBe("Cálculo 1, Segunda 08:00–09:50");
    expect(screen.getByText(/Esta grade tem aula em/)).toBeTruthy();
    expect(window.location.hash).toBe(`#${link}`);
    expect(localStorage.getItem("gradear.blocked")).toBe("[1,0,0,0,0,0]");
  });
  it("keeps a kept week, with a line that says it", async () => {
    block("2M1");
    localStorage.setItem(
      "gradear.kept",
      JSON.stringify({ term: "2027.1", weeks: ["MAT0025-01", "MAT0025-02"] }),
    );
    await open([CALC], "d=MAT0025&c=gama&s=pronta&a=MAT0025-02");
    await press("2 guardadas");
    const kept = within(
      screen.getByRole("list", { name: "Semanas guardadas" }),
    ).getAllByRole("listitem");
    const notes = screen.getAllByText(
      "Tem aula em seg 08:00–08:55, e você marcou que não pode.",
    );
    expect(notes).toHaveLength(1);
    expect(kept[0].contains(notes[0])).toBe(true);
  });
  it("never celebrates it: “ACHOOU!” leaves with the mark", async () => {
    await open([CALC], "d=MAT0025&c=gama&s=grades");
    await act(async () => undefined);
    const cards = screen.getByRole("list", { name: "Melhores grades" });
    expect(within(cards).getAllByRole("listitem")).toHaveLength(3);
    cleanup();
    await open([CALC], "d=MAT0025&c=gama&s=pronta&a=MAT0025-01");
    await mark("Segunda 08:00, Cálculo 1", "Não posso");
    expect(
      screen.getByRole("heading", { name: "Grade escolhida" }),
    ).toBeTruthy();
    expect(button("Ver outra · 2 grades")).toBeTruthy();
  });
});

describe("a pinned section with a class in the marked hour", () => {
  const pinned = "d=MAT0025&c=gama&f=MAT0025-01";

  it("only frees unpinned hours when the search returned no releases", async () => {
    vi.spyOn(blocked, "freeingOf").mockReturnValue({
      releases: [],
      searched: false,
      more: false,
      lost: [],
    });
    block("2M1 6M3");
    await open(
      both,
      "d=MAT0025,FGA0100&f=MAT0025-01&s=semana&a=MAT0025-01.FGA0100-02",
    );
    expect(button("Soltar a turma")).toBeTruthy();
    await press(/^Liberar [a-z]/);
    expect(localStorage.getItem("gradear.blocked")).toBe("[1,0,0,0,0,0]");
  });
  it("stays in the schedules, with a notice and the way to let it go", async () => {
    block("2M1");
    await open([CALC], `${pinned}&s=semana`);
    expect(said()).toContain("1 grade possível");
    expect(classes()[0]).toBe("Cálculo 1, Segunda 08:00–09:50");
    expect(said()).toContain("Você fixou a turma 01 de Cálculo 1");
    // It is the pin that keeps it: another schedule would have the same class.
    expect(hidden(/Ver outra/)).toBeNull();
    await press("Soltar a turma");
    expect(param("f")).toBeNull();
    expect(said()).toContain("2 grades possíveis");
  });
  it("is told on the list of schedules too", async () => {
    block("2M1");
    await open([CALC], `${pinned}&s=grades`);
    expect(said()).toContain(
      "Você fixou a turma 01 de Cálculo 1, com aula em seg 08:00–08:55, e marcou que não pode. Ela continua nas grades.",
    );
    await press("Soltar a turma");
    expect(said()).not.toContain("Você fixou");
  });
});

describe("a required course with no section left", () => {
  const LIST = "d=MAT0025,FGA0100&c=gama&s=grades";

  it("reports a timeout even before the first release is found", async () => {
    vi.spyOn(blocked, "freeingOf").mockReturnValue({
      releases: [],
      searched: false,
      more: false,
      lost: [],
    });
    block("24M12 6M3");
    await open(both, LIST);
    expect(said()).toContain(
      "O tempo acabou antes de olhar todos: pode haver outros.",
    );
  });

  it("says which one and which hour to free, and one touch gives schedules", async () => {
    block("24M12 6M3");
    await open(both, LIST);
    expect(said()).toContain(
      "Nenhuma grade possível nos horários em que você pode.",
    );
    expect(said()).toContain(
      "Programação ficou sem turma: todas têm aula em horário que você não pode.",
    );
    expect(said()).not.toContain("Cálculo 1 ficou sem turma");
    expect(said()).not.toContain("Só com estas disciplinas não sai grade");
    expect(
      screen
        .getAllByRole("button", { name: /^Liberar/ })
        .map(({ textContent }) => textContent),
    ).toEqual([
      "Liberar sex 10:00–10:55 (2 grades)",
      "Liberar seg e qua 08:00–09:50 (2 grades)",
    ]);
    await press(/^Liberar sex 10:00/);
    expect(said()).toContain("2 grades possíveis");
    expect(document.activeElement?.id).toBe("panel-title");
    expect(localStorage.getItem("gradear.blocked")).toBe("[3,0,3,0,0,0]");
  });
  it("names all the hours when one is not enough", async () => {
    block("2M12 6M3");
    await open(
      [
        course("MAT0025", "Cálculo 1", ["2M12"]),
        course("FGA0100", "Programação", ["6M34"]),
      ],
      LIST,
    );
    expect(button("Liberar seg 08:00–09:50, sex 10:00–10:55 (1 grade)"));
  });
  it("does not promise a schedule when the hours are not the only problem", async () => {
    block("2M1");
    await open(
      [
        course("MAT0025", "Cálculo 1", ["2M12"]),
        course("FGA0100", "Programação", ["3M12"]),
        course("FGA0200", "Algoritmos", ["3M12"]),
      ],
      "d=MAT0025,FGA0100,FGA0200&c=gama&s=grades",
    );
    expect(said()).toContain("Para Cálculo 1 voltar a ter turma, libere:");
    expect(button("Liberar seg 08:00–08:55").textContent).not.toContain(
      "grade",
    );
    expect(said()).toContain(
      "Nos horários em que você pode, Programação e Algoritmos batem: ter 08:00–09:50.",
    );
  });
  it("says that there may be others when the time ended first", async () => {
    block("2M1");
    await open(
      [course("MAT0025", "Cálculo 1", ["2M12"])],
      "d=MAT0025&c=gama&s=grades",
      always,
    );
    expect(button("Liberar seg 08:00–08:55 (pelo menos 1 grade)")).toBeTruthy();
  });
  it("gives the same way out on the guided path", async () => {
    block("24M12 6M3");
    await open(both, "d=MAT0025,FGA0100&c=gama&s=caminho");
    expect(said()).toContain("Programação ficou sem turma");
    await press(/^Liberar sex 10:00/);
    await waitFor(() => expect(button(/Começar/)).toBeTruthy());
  });
});

describe("the guided path after an hour is marked", () => {
  const path = () => JSON.parse(sessionStorage.getItem("gradear.guide")!);

  it("warns about a kept week opened from the deck", async () => {
    block("2M1");
    localStorage.setItem(
      "gradear.kept",
      JSON.stringify({ term: "2027.1", weeks: ["MAT0025-01+FGA0100-02"] }),
    );
    await open(both, "d=MAT0025,FGA0100&c=gama&s=caminho");
    await press(/Começar/);
    await press(/Continuar/);
    await press(/Ver finalistas/);
    await screen.findByText(/Pergunta 3 de 3/);
    await press("1 guardada");
    expect(
      within(
        screen.getByRole("list", { name: "Semanas guardadas" }),
      ).queryByText(/Tem aula em seg 08:00/),
    ).toBeTruthy();
  });
  it("keeps the answers and the screen, and deals the cards again", async () => {
    await open(both, "d=MAT0025,FGA0100&c=gama&s=caminho");
    await press(/Começar/);
    await press(/^Um dia livre/);
    await press(/Continuar/);
    await press(/Ver finalistas/);
    await screen.findByText(/Pergunta 3 de 3/);
    await press(/^Descartar/);
    const { offer, want } = path();
    expect(want).toHaveLength(1);
    expect(path().deck.index).toBe(1);

    fireEvent.click(
      within(screen.getByRole("navigation", { name: "Principal" })).getByRole(
        "button",
        { name: "Semana" },
      ),
    );
    await act(async () => undefined);
    await mark(/^Segunda 08:00/, "Não posso");
    expect(path()).toMatchObject({
      offer,
      want,
      screen: "third",
      deck: { index: 0, history: [] },
    });
    cleanup();
    await open(both, "d=MAT0025,FGA0100&c=gama&s=caminho");
    expect(await screen.findByText(/Pergunta 3 de 3/)).toBeTruthy();
    expect(said()).not.toContain("A oferta mudou");
    expect(path().want).toEqual(want);
  });
});

describe("an optional course in the marked hours", () => {
  it("leaves the schedules, and the screen says so", async () => {
    block("2M1");
    await open(
      [CALC, course("FGA0100", "Programação", ["2M12"])],
      "d=MAT0025,FGA0100~&c=gama&s=grades",
    );
    expect(said()).toContain(
      "Sem turma nos horários em que você pode: FGA0100. Essas disciplinas ficam fora das grades.",
    );
    expect(said()).toContain("2 grades possíveis");
  });
  it("tells when only a full section is left, and not that all of them are", async () => {
    block("2M1");
    await open(
      [
        {
          ...CALC,
          sections: CALC.sections.map((section, i) => ({
            ...section,
            seats: { offered: 40, taken: i === 0 ? 10 : 40 },
          })),
        },
      ],
      "d=MAT0025&c=gama&s=grades",
    );
    expect(said()).toContain(
      "Nos horários em que você pode, só há turma lotada: MAT0025.",
    );
    expect(said()).not.toContain("Todas as turmas estão lotadas");
  });
});
