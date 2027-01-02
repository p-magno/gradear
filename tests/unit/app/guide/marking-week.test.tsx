// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  DAY_BLOCKS,
  parseMeetingTimes,
} from "../../../../src/adapters/unb/meeting-time";
import * as planner from "../../../../src/planner/planner";
import { Planner } from "../../../../src/app/planner/planner";
import {
  always,
  course,
  open,
  spawnWith,
} from "../../../fixtures/open-planner";
import { renderPlanner } from "../../../fixtures/render-planner";

const button = (name: string | RegExp) => screen.getByRole("button", { name });
const hidden = (name: string | RegExp) =>
  screen.queryByRole("button", { name });
const heading = (name: string | RegExp) =>
  screen.queryByRole("heading", { name });
const said = () => screen.getByRole("main").textContent ?? "";
const settle = () => act(async () => undefined);
const press = async (...names: (string | RegExp)[]) => {
  for (const name of names) {
    fireEvent.click(button(name));
    await settle();
  }
};
const param = (name: string) =>
  new URLSearchParams(window.location.hash.slice(1)).get(name);
/** As the device keeps the hours, before the page opens. */
const block = (times: string) =>
  localStorage.setItem(
    "gradear.blocked",
    JSON.stringify(parseMeetingTimes(times).week),
  );
const blocked = () => JSON.parse(localStorage.getItem("gradear.blocked")!);
/** The hours of the marking week, as a screen reader says them. */
const hours = () =>
  screen
    .getAllByRole("button", {
      name: /^(Segunda|Terça|Quarta|Quinta|Sexta|Sáb)/,
    })
    .map((hour) => hour.getAttribute("aria-label"));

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
const PATH = "d=MAT0025,FGA0100&s=caminho";

const ASK = /Marque quando você não pode/;
const DECK_ASK = /Não pode em algum destes horários\?/;
const LINE = /^Você não pode:/;
const CARD = /^Semana da grade/;
/** What the line says, with the space that keeps the last hour and the dot together as any other. */
const marked = () => button(LINE).textContent!.replace("\u00a0", " ");

/** From the first screen to the deck, with these answers to question 1. */
const toDeck = (...answers: RegExp[]) =>
  press(/Começar/, ...answers, /Continuar/, /Ver finalistas/);

describe("the line below “Começar”", () => {
  it("is optional, and opens an empty week with every hour of UnB", async () => {
    await open(both, PATH);
    expect(button(/Começar/)).toHaveProperty("disabled", false);
    const line = button(ASK);
    expect(line.textContent).toContain(
      "Trabalho, estágio ou outro compromisso?",
    );
    await press(ASK);
    expect(document.activeElement).toBe(heading("Quando você não pode?"));
    // Monday to Saturday, the evening always there.
    expect(hours()).toHaveLength(6 * DAY_BLOCKS.length);
    expect(hours()).toContain("Sábado 08:00");
    expect(hours()).toContain(`Segunda ${DAY_BLOCKS.at(-1)!.starts}`);
    expect(hidden(/Começar/)).toBeNull();
    expect(hidden("Limpar")).toBeNull();
    expect(button(/^Pronto/).textContent).toBe("Pronto · 5 grades");
  });

  it("marks and unmarks with one touch, and says the hours on the way back", async () => {
    await open(both, PATH);
    await press(ASK, "Segunda 08:00");
    expect(button(/^Pronto/).textContent).toBe("Pronto · 2 grades");
    expect(screen.getByText("2 grades").getAttribute("role")).toBe("status");
    await press("Segunda 08:00, não posso");
    expect(button(/^Pronto/).textContent).toBe("Pronto · 5 grades");
    await press("Segunda 08:00", "Segunda 08:55", /^Pronto/);
    expect(heading("Quando você não pode?")).toBeNull();
    expect(marked()).toBe("Você não pode: seg 08:00–09:50 · Mudar");
    // The focus goes back to where the week was opened from.
    expect(document.activeElement).toBe(button(LINE));
    expect(said()).toContain(
      "Há 2 grades sem choque e nos horários em que você pode.",
    );
    expect(blocked()).toEqual([3, 0, 0, 0, 0, 0]);
    // Only on the device: the address says nothing of it, not even a chosen schedule.
    expect(window.location.hash).toBe(`#${PATH}`);
  });

  it("never shows the old number while the schedules are counted again", async () => {
    await open(both, PATH);
    await press(ASK);
    fireEvent.click(button("Segunda 08:00"));
    expect(button(/^Pronto/).textContent).toBe("Pronto · contando…");
    await settle();
    expect(button(/^Pronto/).textContent).toBe("Pronto · 2 grades");
  });

  const many = ["A", "B", "C", "D"].map((name, i) =>
    course(
      `MAT000${i}`,
      name,
      [2, 3, 4, 5, 6].flatMap((day) => [`${day}M${i + 1}`, `${day}T${i + 2}`]),
    ),
  );
  it("uses the start count even with a saved choice by time", async () => {
    sessionStorage.setItem(
      "gradear.guide",
      JSON.stringify({
        offer: "2027.1|2026-12-21|MAT0000:10,MAT0001:10,MAT0002:10,MAT0003:10",
        screen: "start",
        trail: [{ course: "MAT0000", ids: ["01"] }],
      }),
    );
    await open(many, "d=MAT0000,MAT0001,MAT0002,MAT0003&s=caminho", always);
    await press(ASK);
    expect(button(/^Pronto/).textContent).toMatch(
      /^Pronto · pelo menos [\d.]+ grades$/,
    );
  });

  it("says “pelo menos” when the search stopped before the end", async () => {
    await open(many, "d=MAT0000,MAT0001,MAT0002,MAT0003&s=caminho", always);
    await press(ASK);
    expect(button(/^Pronto/).textContent).toMatch(
      /^Pronto · pelo menos [\d.]+ grades$/,
    );
  });

  it("writes “evitar” where it was, and changes it to “não posso” at a touch", async () => {
    await open(both, `${PATH}&e=1.0.0.0.0.0`);
    await press(ASK);
    expect(hours().filter((name) => name!.includes(","))).toEqual([
      "Segunda 08:00, evitar",
    ]);
    expect(button("Segunda 08:00, evitar").textContent).toBe("evitar");
    await press("Segunda 08:00, evitar");
    expect(button("Segunda 08:00, não posso").textContent).toBe("não posso");
    // One mark for each hour: the preference left the address.
    expect(param("e")).toBeNull();
    await press("Segunda 08:00, não posso");
    expect(hours()).toContain("Segunda 08:00");
  });

  it("clears only what it marks", async () => {
    block("3M1");
    await open(both, `${PATH}&e=1.0.0.0.0.0`);
    await press(LINE, "Limpar");
    expect(hours().filter((name) => name!.includes(","))).toEqual([
      "Segunda 08:00, evitar",
    ]);
    expect(param("e")).toBe("1.0.0.0.0.0");
    expect(document.activeElement).toBe(heading("Quando você não pode?"));
  });

  it("stays, with the hour to free, when the marks leave no schedule", async () => {
    await open(both, PATH);
    await press(ASK, "Segunda 08:00", "Sexta 10:00");
    expect(button(/^Pronto/).textContent).toBe("Pronto · nenhuma grade");
    expect(button(/^Liberar seg 08:00/)).toBeTruthy();
    await press(/^Pronto/);
    expect(heading("Ainda não dá para montar a grade.")).toBeTruthy();
    expect(said()).toContain("Programação ficou sem turma");
    expect(marked()).toBe(
      "Você não pode: seg 08:00–08:55, sex 10:00–10:55 · Mudar",
    );
    await press(/^Liberar sex 10:00/);
    expect(button(/Começar/)).toBeTruthy();
    expect(marked()).toContain("seg 08:00–08:55 ·");
  });

  it("is not offered when no schedule fits for another reason", async () => {
    const clash = [
      course("MAT0025", "Cálculo 1", ["24M12"]),
      course("FGA0100", "Programação", ["24M12"]),
    ];
    await open(clash, PATH);
    expect(heading("Ainda não dá para montar a grade.")).toBeTruthy();
    expect(hidden(ASK)).toBeNull();
    expect(hidden(LINE)).toBeNull();
  });
});

describe("the same week in the deck", () => {
  const place = () => screen.getByText(/^\d+ de \d+$/).textContent;

  function stopSearch(result: "timeout" | "failure" | "answers") {
    const create = planner.createPlanner;
    vi.spyOn(planner, "createPlanner").mockImplementation((spawn, on) => {
      const search = create(spawn, on);
      return {
        ...search,
        run(request) {
          if (
            request.guide &&
            (result === "answers" ? request.guide.must : request.blocked)
          ) {
            if (result === "failure") on.onError();
            else
              on.onPlan({
                found: result === "answers" ? 1 : 0,
                complete: false,
                schedules: [],
                drops: [],
                guide: { left: 0, tally: [], sections: {} },
              });
          } else search.run(request);
        },
      };
    });
  }

  it.each(["timeout", "failure"] as const)(
    "keeps marked hours without ruling out a match by time after a %s",
    async (result) => {
      stopSearch(result);
      await open(both, PATH);
      await toDeck();
      await press(DECK_ASK, "Segunda 08:00", /^Pronto/, "Por horário");
      expect(said()).toContain(
        result === "failure" ? "A busca falhou" : "nenhuma apareceu a tempo",
      );
      expect(heading("Nenhuma grade combina")).toBeNull();
      expect(heading("Por horário")).toBeTruthy();
      expect(said()).not.toContain("a última escolha");
      expect(marked()).toContain("seg 08:00–08:55 · Mudar");
    },
  );

  it("reports a timeout before a match with the answers even without marked hours", async () => {
    stopSearch("answers");
    await open(both, PATH);
    await toDeck(/Sexta livre/);
    expect(said()).not.toContain("descartou todas");
    expect(said()).toContain("nenhuma apareceu a tempo");
  });

  it("shows the search when closing before new cards arrive after a timeout", async () => {
    stopSearch("timeout");
    await open(both, PATH);
    await toDeck();
    await press(DECK_ASK, "Segunda 08:00", /^Pronto/, LINE);
    fireEvent.click(button("Limpar"));
    fireEvent.click(button(/^Pronto/));
    expect(heading("Embaralhando as grades…")).toBeTruthy();
    expect(said()).not.toContain("descartou todas");
    await settle();
    expect(place()).toBe("1 de 5");
  });

  it("stops shuffling on the first screen after a failure", async () => {
    stopSearch("failure");
    block("2M1");
    await open(both, PATH);
    expect(said()).toContain("A busca falhou");
    expect(said()).not.toContain("Embaralhando as grades…");
  });

  it("still says when every card was discarded", async () => {
    await open(both, PATH);
    await toDeck(/Sexta livre/);
    expect(place()).toBe("1 de 2");
    await press("Descartar", "Descartar");
    expect(heading("Você descartou todas as cartas.")).toBeTruthy();
  });

  it("reports a timeout in the week and deck without blaming the marked hours", async () => {
    stopSearch("timeout");
    await open(both, PATH);
    await toDeck();
    await press(DECK_ASK, "Segunda 08:00");
    expect(button(/^Pronto/).textContent).toBe(
      "Pronto · nenhuma apareceu a tempo",
    );
    expect(
      screen.getByText("nenhuma apareceu a tempo").getAttribute("role"),
    ).toBe("status");
    await press(/^Pronto/);
    expect(said()).toContain(
      "São combinações demais e nenhuma apareceu a tempo.",
    );
    expect(said()).not.toContain("Nenhuma grade cabe");
    expect(said()).not.toContain("descartou todas");
    expect(button(LINE)).toBeTruthy();
  });

  it("shows a failed search inside the week and counts again after clearing", async () => {
    stopSearch("failure");
    await open(both, PATH);
    await press(ASK);
    button("Segunda 08:00").focus();
    await press("Segunda 08:00");
    expect(document.activeElement).toBe(button("Segunda 08:00, não posso"));
    expect(button(/^Pronto/).textContent).toBe("Pronto");
    expect(said()).not.toContain("contando");
    expect(screen.getByRole("alert").textContent).toContain("A busca falhou.");
    button("Segunda 08:00, não posso").focus();
    await press("Segunda 08:00, não posso");
    expect(document.activeElement).toBe(button("Segunda 08:00"));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(button(/^Pronto/).textContent).toBe("Pronto · 5 grades");
  });

  it("counts with the answers given, and deals the cards again", async () => {
    await open(both, PATH);
    await toDeck(/Sexta livre/);
    expect(place()).toBe("1 de 2");
    await press("Descartar");
    expect(place()).toBe("2 de 2");
    await press(DECK_ASK);
    expect(heading("Quando você não pode?")).toBeTruthy();
    expect(button(/^Pronto/).textContent).toBe("Pronto · 2 grades");
    await press("Terça 08:00");
    // Two schedules fit in all, and one of them keeps Friday free.
    expect(button(/^Pronto/).textContent).toBe("Pronto · 1 grade");
    await press(/^Pronto/);
    expect(place()).toBe("1 de 1");
    expect(
      within(screen.getByRole("group", { name: CARD }))
        .getAllByRole("img")
        .filter((drawn) =>
          drawn.getAttribute("aria-label")!.includes("terça, 8h"),
        ),
    ).toEqual([]);
    expect(marked()).toBe("Você não pode: ter 08:00–08:55 · Mudar");
    expect(document.activeElement).toBe(button(LINE));
  });

  it("keeps the answers, the screen and the kept weeks, also after a reload", async () => {
    await open(both, PATH);
    await toDeck(/Sexta livre/);
    await press("Guardar");
    await press(DECK_ASK, "Terça 08:00", /^Pronto/);
    const before = sessionStorage.getItem("gradear.guide");
    expect(JSON.parse(before!)).toMatchObject({
      screen: "third",
      want: ["freeFriday"],
      deck: { index: 0, history: [] },
    });
    cleanup();
    renderPlanner(<Planner spawn={spawnWith()} />);
    await screen.findByRole("button", { name: LINE });
    await settle();
    expect(said()).not.toContain("A oferta mudou");
    expect(said()).toContain("Pergunta 3 de 3");
    expect(place()).toBe("1 de 1");
    expect(button("1 guardada")).toBeTruthy();
    expect(sessionStorage.getItem("gradear.guide")).toBe(before);
    await press("Voltar à pergunta 2", "Voltar");
    expect(button(/Sexta livre/).getAttribute("aria-pressed")).toBe("true");
  });

  it("leaves a kept week where it was, with a notice", async () => {
    await open(both, PATH);
    await toDeck(/Sexta livre/);
    await press("Guardar", "Guardar");
    // Both cards were kept: the choice is among them, and the line stays.
    await press(DECK_ASK, "Terça 08:00", /^Pronto/);
    await press("Descartar");
    expect(heading("Qual você quer levar?")).toBeTruthy();
    expect(
      screen.getAllByText(/^Tem aula em/).map((n) => n.textContent),
    ).toEqual(["Tem aula em ter 08:00–08:55, e você marcou que não pode."]);
    await press("Ver, comparar ou tirar");
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getAllByText(/^Guardada \d/)).toHaveLength(2);
    expect(within(dialog).getAllByText(/^Tem aula em/)).toHaveLength(1);
  });

  it("drops the old card and undo history after removing an avoided hour", async () => {
    await open(both, `${PATH}&e=0.1.0.0.0.0`);
    await toDeck();
    await press("Descartar", DECK_ASK, "Terça 08:00, evitar");
    await press("Terça 08:00, não posso", /^Pronto/);
    expect(param("e")).toBeNull();
    expect(JSON.parse(sessionStorage.getItem("gradear.guide")!).deck).toEqual({
      index: 0,
      history: [],
    });
    expect(place()).toBe("1 de 5");
  });

  it("keeps the restart notice and fresh deck after unpinning while marking", async () => {
    block("6M3");
    await open(both, `${PATH}&f=FGA0100-02`);
    await toDeck();
    await press("Descartar", LINE, "Soltar a turma", /^Pronto/);
    expect(said()).toContain("A oferta mudou, recomeçamos daqui.");
    await toDeck();
    expect(place()).toBe("1 de 2");
    expect(JSON.parse(sessionStorage.getItem("gradear.guide")!).deck).toEqual({
      index: 0,
      history: [],
    });
  });

  it("deals again after making a course optional even if both marks are cleared", async () => {
    await open(both, PATH);
    await toDeck();
    await press("Descartar", DECK_ASK, "Segunda 08:00", "Sexta 10:00");
    await press("Programação (2 grades)");
    await press(
      "Segunda 08:00, não posso",
      "Sexta 10:00, não posso",
      /^Pronto/,
    );
    expect(place()).toBe("1 de 8");
    expect(button("Desfazer")).toHaveProperty("disabled", true);
  });

  it("deals again after unpinning the only section even with the same offer", async () => {
    block("6M3");
    const extra = course("FGA0200", "Extra", ["6M34"]);
    await open([CALC, extra], "d=MAT0025,FGA0200~&s=caminho&f=FGA0200-01");
    await toDeck();
    expect(place()).toBe("1 de 6");
    await press("Descartar", LINE, "Soltar a turma", /^Pronto/);
    expect(place()).toBe("1 de 3");
    expect(button("Desfazer")).toHaveProperty("disabled", true);
  });

  it("stays at the same card when nothing changed in the end", async () => {
    await open(both, PATH);
    await toDeck(/Sexta livre/);
    await press("Descartar", DECK_ASK, "Terça 08:00");
    await press("Terça 08:00, não posso", /^Pronto/);
    expect(place()).toBe("2 de 2");
    await press("Desfazer");
    expect(place()).toBe("1 de 2");
  });

  it("says which hour to free when nothing has the answers any more", async () => {
    await open(both, PATH);
    await toDeck(/Sexta livre/);
    await press(DECK_ASK, "Segunda 08:00");
    // There are schedules, but only with a class on Friday.
    expect(button(/^Pronto/).textContent).toBe("Pronto · nenhuma grade");
    expect(button("Liberar seg 08:00–08:55")).toBeTruthy();
    await press(/^Pronto/);
    expect(said()).toContain(
      "Nenhuma grade com as suas respostas cabe nos horários em que você pode.",
    );
    expect(said()).not.toContain("descartou todas");
    expect(button(LINE)).toBeTruthy();
    await press("Liberar seg 08:00–08:55");
    expect(place()).toBe("1 de 2");
    expect(button(DECK_ASK)).toBeTruthy();
  });

  it("says which hour to free when no schedule is left at all", async () => {
    await open(both, PATH);
    await toDeck();
    await press("Guardar");
    await press(DECK_ASK, "Segunda 08:00", "Sexta 10:00", /^Pronto/);
    expect(said()).toContain("Programação ficou sem turma");
    expect(said()).not.toContain("descartou todas");
    expect(button(LINE)).toBeTruthy();
    // The kept one is still there to be taken.
    expect(button(/^Semana da/)).toBeTruthy();
    await press(/^Liberar sex 10:00/);
    expect(place()).toMatch(/^1 de/);
  });

  it("does not show the cards as new while the deck is dealt again", async () => {
    await open(both, PATH);
    await toDeck();
    await press(DECK_ASK);
    fireEvent.click(button("Segunda 08:00"));
    fireEvent.click(button(/^Pronto/));
    expect(said()).toContain("Refazendo o baralho com os seus horários…");
    expect(button("Guardar")).toHaveProperty("disabled", true);
    await settle();
    expect(button("Guardar")).toHaveProperty("disabled", false);
  });
});

describe("the question by time, with a choice the marks left without a section", () => {
  it("explains why it is empty, and how to go on", async () => {
    await open(both, PATH);
    await toDeck();
    await press("Por horário");
    await press(/^ter e qui 8h/);
    await press("Baralho", DECK_ASK, "Terça 08:00", /^Pronto/, "Por horário");
    expect(heading("Nenhuma grade combina")).toBeTruthy();
    expect(said()).toContain(
      "Nenhuma grade com as suas escolhas cabe nos horários em que você pode.",
    );
    expect(button(LINE)).toBeTruthy();
    expect(button("Desfazer")).toHaveProperty("disabled", false);
    await press("Liberar ter 08:00–08:55");
    expect(heading("Nenhuma grade combina")).toBeNull();
  });
});

describe("unfinished searches in the questions", () => {
  function answerWith(result: "partial" | "zero" | "failure" | "complete") {
    let interrupted = false;
    const create = planner.createPlanner;
    vi.spyOn(planner, "createPlanner").mockImplementation((spawn, on) => {
      const search = create(spawn, on);
      return {
        ...search,
        run(request) {
          if (request.guide && interrupted) {
            if (result === "failure") on.onError();
            else
              on.onPlan({
                found: result === "partial" ? 9 : 0,
                complete: result === "complete",
                schedules: [],
                drops: [],
                guide: {
                  left: 0,
                  tally: result === "partial" ? [9] : [],
                  sections: {},
                },
                ...(result === "complete"
                  ? {
                      deadEnd: {
                        clashes: [],
                        tooManyCredits: false,
                        together: false,
                        searched: true,
                        more: false,
                      },
                    }
                  : {}),
              });
          } else search.run(request);
        },
      };
    });
    return () => {
      interrupted = true;
    };
  }

  it.each(["partial", "zero"] as const)(
    "does not rule out unseen schedules after %s",
    async (result) => {
      const interrupt = answerWith(result);
      await open(both, PATH);
      await press(/Começar/, /Continuar/);
      interrupt();
      await press(/Ver finalistas/, "Voltar à pergunta 2");
      expect(said()).not.toContain(
        "Nenhuma grade combina com o que você marcou",
      );
      expect(said()).not.toContain("Nenhuma grade tem tudo isso junto");
      expect(said()).not.toContain("pelo menos 0 grades");
      expect(button(/Ir à UnB por uma disciplina só/)).toHaveProperty(
        "disabled",
        false,
      );
      expect(button(/Ver finalistas/)).toHaveProperty("disabled", false);
    },
  );

  it("ends the waiting state after a failure and offers a way back", async () => {
    const interrupt = answerWith("failure");
    await open(both, PATH);
    await press(/Começar/, /Continuar/);
    interrupt();
    await press(/Ver finalistas/, "Voltar à pergunta 2");
    expect(said()).toContain("A busca falhou");
    expect(said()).not.toContain("Embaralhando as grades…");
    expect(said()).not.toContain("Contando…");
    expect(button("Voltar")).toHaveProperty("disabled", false);
  });

  it("keeps the complete zero result blocking options and continuing", async () => {
    const interrupt = answerWith("complete");
    await open(both, PATH);
    await press(/Começar/, /Continuar/);
    interrupt();
    await press(/Ver finalistas/, "Voltar à pergunta 2");
    expect(said()).toContain("Nenhuma grade combina com o que você marcou");
    expect(said()).toContain("Nenhuma grade tem tudo isso junto");
    expect(button(/Ir à UnB por uma disciplina só/)).toHaveProperty(
      "disabled",
      true,
    );
    expect(button(/Ver finalistas/)).toHaveProperty("disabled", true);
    expect(button("Voltar")).toHaveProperty("disabled", false);
  });

  it("does not suggest undo in by-time when there is no choice to undo", async () => {
    const create = planner.createPlanner;
    vi.spyOn(planner, "createPlanner").mockImplementation((spawn, on) => {
      const search = create(spawn, on);
      return {
        ...search,
        run(request) {
          if (request.guide && request.blocked)
            on.onPlan({
              found: 0,
              complete: true,
              schedules: [],
              drops: [],
              guide: { left: 0, tally: [], sections: {} },
              deadEnd: {
                clashes: [],
                tooManyCredits: false,
                together: false,
                searched: true,
                more: false,
              },
            });
          else search.run(request);
        },
      };
    });
    await open(both, PATH);
    await toDeck();
    await press(DECK_ASK, "Segunda 08:00", /^Pronto/, "Por horário");
    expect(button("Desfazer")).toHaveProperty("disabled", true);
    expect(said()).not.toContain("desfaça a última escolha");
    expect(button("Voltar à pergunta 2")).toHaveProperty("disabled", false);
  });
});

describe("regressions after interrupted searches", () => {
  it("retries after going back from a single failure and retains answers without their weights", async () => {
    let interrupt = false,
      failedOnce = false;
    const create = planner.createPlanner;
    vi.spyOn(planner, "createPlanner").mockImplementation((spawn, on) => {
      const search = create(spawn, on);
      return {
        ...search,
        run(request) {
          if (request.guide && interrupt && !failedOnce) {
            failedOnce = true;
            on.onError();
          } else search.run(request);
        },
      };
    });
    await open(both, PATH);
    await press(/Começar/, /^Sexta livre/);
    interrupt = true;
    await press(/Continuar/);
    await press("Voltar");
    expect(button(/^Sexta livre/).getAttribute("aria-pressed")).toBe("true");
    expect(location.hash).not.toContain("freeDays.S");
  });

  it("keeps the question title, focus and list link after failure", async () => {
    let interrupt = false;
    const create = planner.createPlanner;
    vi.spyOn(planner, "createPlanner").mockImplementation((spawn, on) => {
      const search = create(spawn, on);
      return {
        ...search,
        run(request) {
          if (request.guide && interrupt) on.onError();
          else search.run(request);
        },
      };
    });
    await open(both, PATH);
    await press(/Começar/);
    interrupt = true;
    await press(/Continuar/);
    const title = screen.getByRole("heading", {
      name: "O que estraga a sua semana?",
    });
    expect(document.activeElement).toBe(title);
    expect(title.id).toBe("panel-title");
    expect(button("Ver a lista completa de grades")).toBeTruthy();
  });
});
