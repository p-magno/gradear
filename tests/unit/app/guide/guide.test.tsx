// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { renderPlanner as render } from "../../../fixtures/render-planner";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { withFreshSeats } from "../../../../scripts/merge-offerings.mjs";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { Planner } from "../../../../src/app/planner/planner";
import { type PlanRequest, plan } from "../../../../src/planner/plan";

const sampleOf = (name: string) =>
  JSON.parse(readFileSync(`data/sample/${name}.json`, "utf8"));
/** As the build publishes it: the seats of December are not shown (ADR 0038). */
const offering = withFreshSeats(sampleOf("offering"));
const reviews = [sampleOf("reviews-undb")];

/** The real search, on the same thread. */
class FakeWorker {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  terminate() {}
  postMessage(request: PlanRequest) {
    queueMicrotask(() =>
      this.onmessage?.({ data: plan(request, travelMinutes) }),
    );
  }
}

const COURSES = "FGA0146,FGA0108,FGA0157,FGA0313,FGA0073,FGA0071";

async function open(worker: typeof FakeWorker = FakeWorker) {
  window.history.replaceState(null, "", `/#d=${COURSES}&s=caminho`);
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ sample: true, offering, reviews }),
    }),
  );
  vi.stubGlobal("Worker", worker);
  render(<Planner />);
  await screen.findByRole("heading", { name: /Sua grade em cinco minutos/ });
  await act(async () => undefined);
}

const click = (name: RegExp | string) =>
  fireEvent.click(screen.getByRole("button", { name }));

beforeEach(() => sessionStorage.clear());
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("Guide", () => {
  it("shuffles the schedules on the first screen while they are counted", async () => {
    await open(
      class extends FakeWorker {
        postMessage() {}
      },
    );
    expect(screen.getByText("Embaralhando as grades…")).toBeTruthy();
    expect(screen.queryByText(/sem choque/)).toBeNull();
  });

  it("opens with the exact number of schedules and the funnel", async () => {
    await open();
    await waitFor(() =>
      expect(screen.getByText(/Há \d+ grades? sem choque/)).toBeTruthy(),
    );
    const funnel = screen.getByText("Todas").closest("ol") as HTMLElement;
    expect(within(funnel).getByText("120")).toBeTruthy();
  });

  it("shuffles the schedules before the deck and before the question by time", async () => {
    await open();
    await screen.findByText(/Há \d+ grades? sem choque/);
    click(/Começar/);
    click(/Continuar/);
    click(/Ver finalistas/);
    const waiting = () =>
      screen.queryByRole("heading", { name: "Embaralhando as grades…" });
    expect(waiting()).not.toBeNull();
    await waitFor(() => expect(waiting()).toBeNull());
    click("Por horário");
    const pick = await screen.findAllByRole("button", { name: /^Escolher/ });
    fireEvent.click(pick[0]);
    expect(waiting()).not.toBeNull();
    await waitFor(() => expect(waiting()).toBeNull());
  });

  it("shows how many schedules each option leaves, and blocks the ones that leave none", async () => {
    await open();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Começar/ })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click(/Começar/);
    await screen.findByRole("heading", { name: /não pode faltar/ });
    await waitFor(() =>
      expect(screen.getAllByText("ficariam").length).toBeGreaterThan(0),
    );
    const options = screen.getAllByRole("button", { pressed: false });
    expect(options.length).toBeGreaterThanOrEqual(4);
    click(/Sábado livre/);
    expect(
      screen
        .getByRole("button", { name: /Sábado livre/ })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    // an option is undone by touching it again
    click(/Sábado livre/);
    expect(
      screen
        .getByRole("button", { name: /Sábado livre/ })
        .getAttribute("aria-pressed"),
    ).toBe("false");
  });

  it("keeps the path after a reload and ends at the ready screen", async () => {
    await open();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Começar/ })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click(/Começar/);
    await screen.findByRole("heading", { name: /não pode faltar/ });
    click(/Continuar/);
    await screen.findByRole("heading", { name: /estraga/ });
    cleanup();
    render(<Planner />);
    await screen.findByRole("heading", { name: /estraga/ });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Ver finalistas/ }),
      ).toHaveProperty("disabled", false),
    );
    click(/Ver finalistas/);
    await screen.findByText(/Pergunta 3 de 3/);
    click("Por horário");
    await waitFor(() =>
      expect(
        screen
          .getAllByRole("button")
          .some((b) => /Ficar com a melhor/.test(b.textContent ?? "")),
      ).toBe(true),
    );
    click(/Ficar com a melhor/);
    await waitFor(() => expect(window.location.hash).toMatch(/s=pronta&a=/));
  });

  it("goes straight to the result when an answer leaves a single timetable", async () => {
    await open();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Começar/ })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click(/Começar/);
    await screen.findByRole("heading", { name: /não pode faltar/ });
    click(/Continuar/);
    await screen.findByRole("heading", { name: /estraga/ });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Ver finalistas/ }),
      ).toHaveProperty("disabled", false),
    );
    click(/Ver finalistas/);
    click("Por horário");
    for (let round = 0; round < 12; round += 1) {
      if (window.location.hash.includes("s=pronta")) break;
      const option = await screen.findAllByRole("button", {
        name: /grades? · nota até|^Sem /,
      });
      await waitFor(() => expect(option[0]).toHaveProperty("disabled", false));
      fireEvent.click(option[0]);
      await act(async () => undefined);
    }
    await waitFor(() => expect(window.location.hash).toMatch(/s=pronta&a=/));
  });

  it("changes to the deck and keeps a week", async () => {
    await open();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Começar/ })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click(/Começar/);
    click(/Continuar/);
    click(/Ver finalistas/);
    await screen.findByRole("heading", { name: /guardaria esta semana/ });
    const hint = screen.getByText(/setas do teclado/);
    expect(hint.className).toContain("hidden");
    expect(hint.className).toContain("pointer-fine:inline");
    fireEvent.keyDown(
      screen.getByRole("group", { name: "Baralho de semanas" }),
      { key: "ArrowRight" },
    );
    await waitFor(() => expect(screen.getByText(/1 guardada/)).toBeTruthy());
    click("Desfazer");
    await waitFor(() => expect(screen.getByText(/0 guardadas/)).toBeTruthy());
  });

  it("takes the weight of the answers back when the student goes back", async () => {
    await open();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Começar/ })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click(/Começar/);
    click(/Continuar/);
    await screen.findByRole("heading", { name: /estraga/ });
    await waitFor(() =>
      expect(
        screen.getByRole("button", { name: /Maratona de aulas/ }),
      ).toHaveProperty("disabled", false),
    );
    click(/Maratona de aulas/);
    click(/Ver finalistas/);
    await screen.findByText(/Pergunta 3 de 3/);
    expect(window.location.hash).toContain("shortRuns.A");
    click("Voltar à pergunta 2");
    await screen.findByRole("heading", { name: /estraga/ });
    expect(window.location.hash).not.toContain("shortRuns.A");
  });

  it("deals the deck from what the time question already settled", async () => {
    await open();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Começar/ })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click(/Começar/);
    click(/Continuar/);
    click(/Ver finalistas/);
    await screen.findByText(/Pergunta 3 de 3/);
    click("Por horário");
    const pick = await screen.findAllByRole("button", { name: /^Escolher/ });
    fireEvent.click(pick[0]);
    const funnel = () =>
      (screen.getByText("Restam").closest("li") as HTMLElement).querySelector(
        "b",
      )?.textContent;
    await waitFor(() => expect(Number(funnel())).toBeGreaterThan(0));
    await waitFor(() => expect(screen.queryByText(/Embaralhando/)).toBeNull());
    const left = funnel();
    click("Baralho");
    await screen.findByText(new RegExp(`^1 de ${left}$`));
  });

  it("explains the score beside the deck, and a new weight deals it again", async () => {
    await open();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Começar/ })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click(/Começar/);
    click(/Continuar/);
    click(/Ver finalistas/);
    await screen.findByRole("heading", { name: /guardaria esta semana/ });
    click("Pesos e nota");
    const panel = within(
      screen.getByRole("region", { name: "Suas prioridades" }),
    );
    const top = Number(/\d+/.exec(panel.getByText(/Nota desta/).textContent!));
    const points = panel
      .getAllByText(/de \d+ pontos/)
      .map((line) => Number(/\d+/.exec(line.textContent!)));
    const sum = points.reduce((a, b) => a + b, 0);
    expect(Math.abs(sum - top)).toBeLessThanOrEqual(points.length / 2);

    click("Guardar");
    await screen.findByText(/1 guardada/);
    expect(screen.getByText(/^2 de \d+$/)).toBeTruthy();
    click("Diminuir o peso de Sem sábado");
    // Back to the first card, with the kept week still kept.
    await screen.findByText(/^1 de \d+$/);
    expect(screen.getByText(/1 guardada/)).toBeTruthy();
    expect(screen.queryByText(/Embaralhando/)).toBeNull();
    expect(window.location.hash).toMatch(/noWeekend\.\w/);
  });

  it("keeps a week only once when it is dealt again", async () => {
    await open();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Começar/ })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click(/Começar/);
    click(/Continuar/);
    click(/Ver finalistas/);
    await screen.findByRole("heading", { name: /guardaria esta semana/ });
    click("Guardar");
    await screen.findByText(/1 guardada/);
    click("Desfazer");
    await screen.findByText(/0 guardadas/);
    click("Guardar");
    click("Pesos e nota");
    click("Aumentar o peso de Poucos buracos");
    await screen.findByText("Guardada");
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Guardar" })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click("Guardar");
    await screen.findByText(/^2 de \d+$/);
    expect(screen.getByText(/1 guardada/)).toBeTruthy();
    click("Desfazer");
    await screen.findByText(/^1 de \d+$/);
    expect(screen.getByText(/1 guardada/)).toBeTruthy();
  });

  it("still offers a kept week that a new weight took out of the best ones", async () => {
    await open();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Começar/ })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click(/Começar/);
    click(/Continuar/);
    click(/Ver finalistas/);
    await screen.findByRole("heading", { name: /guardaria esta semana/ });
    click("Guardar");
    await screen.findByText(/1 guardada/);
    const [kept] = JSON.parse(localStorage.getItem("gradear.kept")!).weeks;
    // A step of the time question leaves it out of the deck: it is put together again.
    const [course, section] = (kept.split("+")[0] as string).split("-");
    const other = offering.courses
      .find(({ code }) => code === course)!
      .sections.find(({ id }) => id !== section)!;
    const session = JSON.parse(sessionStorage.getItem("gradear.guide")!);
    cleanup();
    sessionStorage.setItem(
      "gradear.guide",
      JSON.stringify({
        ...session,
        mode: "deck",
        trail: [{ course, ids: [other.id] }],
        deck: { index: 9999, history: [] },
      }),
    );
    render(<Planner />);
    expect(
      await screen.findByRole("heading", { name: /Qual você quer levar/ }),
    ).toBeTruthy();
    expect(screen.getByText(/Grade guardada · nota \d+/)).toBeTruthy();
  });

  // It walks the whole path twice, and the CI machine is several times slower than ours.
  it("opens the kept weeks at any moment, also after the page reloads", async () => {
    await open();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Começar/ })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click(/Começar/);
    click(/Continuar/);
    click(/Ver finalistas/);
    await screen.findByRole("heading", { name: /guardaria esta semana/ });
    // The opinions open inside the deck, and their arrows do not move the cards.
    const inside = document.createElement("dialog");
    const deck = screen.getByRole("group", { name: "Baralho de semanas" });
    deck.append(inside);
    fireEvent.keyDown(inside, { key: "ArrowRight" });
    inside.remove();
    expect(screen.getByText(/^1 de \d+$/)).toBeTruthy();
    click("0 guardadas");
    expect(screen.getByText(/Nenhuma semana guardada ainda/)).toBeTruthy();
    click("Fechar");
    click("Guardar");
    await screen.findByText(/^2 de \d+$/);
    click("Guardar");
    await screen.findByText(/^3 de \d+$/);

    cleanup();
    sessionStorage.clear();
    render(<Planner />);
    await screen.findByRole("heading", { name: /Sua grade em cinco minutos/ });
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Começar/ })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click(/Começar/);
    click(/Continuar/);
    click(/Ver finalistas/);
    await screen.findByText("2 guardadas");
    click("2 guardadas");
    const dialog = within(screen.getByRole("dialog"));
    fireEvent.click(dialog.getByLabelText("Comparar a guardada 1"));
    fireEvent.click(dialog.getByLabelText("Comparar a guardada 2"));
    fireEvent.click(
      dialog.getByRole("button", { name: "Comparar 2 guardadas" }),
    );
    expect(dialog.getByRole("table", { name: "Turmas" })).toBeTruthy();
    fireEvent.click(dialog.getAllByRole("button", { name: "Fechar" }).at(-1)!);
    fireEvent.click(dialog.getByRole("button", { name: "Tirar a guardada 2" }));
    fireEvent.click(
      dialog.getByRole("button", { name: "Ficar com a guardada 1" }),
    );
    await waitFor(() => expect(window.location.hash).toMatch(/s=pronta&a=/));
    // Still at hand on the result.
    click("1 guardada");
    expect(screen.getByRole("dialog")).toBeTruthy();
  }, 20_000);

  it("holds three cards: the one on top and the next two, with number and score", async () => {
    await open();
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /Começar/ })).toHaveProperty(
        "disabled",
        false,
      ),
    );
    click(/Começar/);
    click(/Continuar/);
    click(/Ver finalistas/);
    await screen.findByRole("heading", { name: /guardaria esta semana/ });
    const [next, after] = screen.getAllByTestId("behind");
    expect(next.textContent).toMatch(/#2nota \d+/);
    expect(after.textContent).toMatch(/#3nota \d+/);
  });
});
