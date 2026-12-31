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
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { readOffering } from "../../../../src/adapters/unb/offering";
import { exampleWeek } from "../../../../src/app/entry/example-week";
import { Planner } from "../../../../src/app/planner/planner";
import { STEPS } from "../../../../src/app/tour/steps";
import { type PlanRequest, plan } from "../../../../src/planner/plan";

/** The real one, counted: it takes up to 300 ms, so it must not run at every render. */
vi.mock("../../../../src/app/entry/example-week", async (original) => {
  const real =
    await original<typeof import("../../../../src/app/entry/example-week")>();
  return { ...real, exampleWeek: vi.fn(real.exampleWeek) };
});

const sample = (name: string) =>
  JSON.parse(readFileSync(`data/sample/${name}.json`, "utf8"));

/** Answers like the real worker, on the same thread. */
function spawn(): Worker {
  const worker = {
    onmessage: null as ((event: { data: unknown }) => void) | null,
    terminate: () => undefined,
    postMessage: (request: PlanRequest) =>
      queueMicrotask(() =>
        worker.onmessage?.({ data: plan(request, travelMinutes) }),
      ),
  };
  return worker as unknown as Worker;
}
const settle = () => act(() => new Promise((done) => setTimeout(done, 20)));
async function site(hash = "/") {
  window.history.replaceState(null, "", hash);
  render(<Planner spawn={spawn} />);
  await settle();
}
const click = async (name: string | RegExp) => {
  fireEvent.click(screen.getAllByRole("button", { name })[0]);
  await settle();
};
const steps = () => screen.queryByText(new RegExp(`^\\d de ${STEPS.length}$`));

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
  HTMLDialogElement.prototype.showModal ??= vi.fn();
  vi.stubGlobal("fetch", async () => ({
    ok: true,
    json: async () => ({
      sample: true,
      offering: sample("offering"),
      reviews: [sample("reviews-undb")],
    }),
  }));
});
afterEach(async () => {
  if (steps()) await click("Sair");
  cleanup();
  vi.unstubAllGlobals();
});

describe("the tour", () => {
  it("never starts by itself", async () => {
    await site();
    expect(steps()).toBeNull();
    expect(
      screen.getByRole("button", { name: /Primeira vez aqui/ }),
    ).toBeTruthy();
  });

  it("goes through the real screens, with one thing in a frame at each", async () => {
    await site();
    await click(/Primeira vez aqui/);
    for (const [i, step] of STEPS.entries()) {
      expect(steps()?.textContent).toBe(`${i + 1} de ${STEPS.length}`);
      const heading = screen.getByRole("heading", { name: step.title });
      expect(document.activeElement).toBe(heading);
      await waitFor(() => {
        const framed = [...document.querySelectorAll("[data-tour-on]")];
        expect(framed.map((el) => el.getAttribute("data-tour"))).toEqual([
          step.mark,
        ]);
      });
      if (i < STEPS.length - 1) await click("Próximo");
    }
    expect(screen.queryByRole("button", { name: "Próximo" })).toBeNull();
  });

  it("takes the example courses out at the end, or keeps them if asked", async () => {
    await site();
    await click(/Primeira vez aqui/);
    expect(location.hash).toContain("d=");
    await click("Sair");
    expect(location.hash).not.toContain("d=");
    expect(location.hash).not.toContain("c=");
    await click("Conhecer o site");
    for (let i = 1; i < STEPS.length; i++) await click("Próximo");
    await click("Ficar com o exemplo");
    expect(location.hash).toContain("d=");
    expect(location.hash).toContain("s=caminho");
    expect(steps()).toBeNull();
  });

  it("keeps what was chosen on the way, and is not fooled by a second start", async () => {
    await site();
    await click(/Primeira vez aqui/);
    const weigh = STEPS.findIndex(({ panel }) => panel === "priorities");
    for (let i = 0; i < weigh; i++) await click("Próximo");
    await click("Descer Sem sábado");
    const weights = /p=[^&]+/.exec(location.hash)?.[0];
    expect(weights).toBeTruthy();
    await click("Conhecer o site");
    expect(steps()?.textContent).toBe(`1 de ${STEPS.length}`);
    await click("Sair");
    expect(location.hash).not.toContain("d=");
    expect(location.hash).toContain(weights);
    expect(document.activeElement?.id).toBe("panel-title");
  });

  it("leaves the student's own courses alone", async () => {
    const code = sample("offering").courses[0].code;
    await site(`/#d=${code}&s=disciplinas`);
    await click("Conhecer o site");
    expect(location.hash).toContain(`d=${code}`);
    await click("Sair");
    expect(location.hash).toContain(`d=${code}`);
  });

  it("brings the student back when another screen was opened on the way", async () => {
    await site();
    await click(/Primeira vez aqui/);
    await click("Pesos");
    await click("Ir para esta tela");
    expect(location.hash).toContain("s=inicio");
    expect(steps()?.textContent).toBe(`1 de ${STEPS.length}`);
  });

  /** A course of the main department that the plain example does not take, with a comment. */
  function commented(published: boolean) {
    const offering = readOffering(sample("offering"));
    const plain = exampleWeek(offering, ["gama"], [], 32)!.picks.map(
      (pick) => pick.course,
    );
    const course = offering.courses.find(
      ({ code, sections }) =>
        code.startsWith("FGA") &&
        !plain.includes(code) &&
        sections.some((s) => s.campus === "gama" && s.professors.length > 0),
    )!;
    const professor = course.sections.find(
      (s) => s.campus === "gama" && s.professors.length > 0,
    )!.professors[0];
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      json: async () => ({
        sample: true,
        reviewsPublished: published,
        offering: sample("offering"),
        reviews: [sample("reviews-undb")],
        lines: [
          {
            course: course.code,
            professor,
            aspect: "teaching",
            stance: "positive",
            text: "Explica bem.",
            count: 1,
            latest: "2026-03",
          },
        ],
      }),
    }));
    return course.code;
  }

  it("lends an example with comments, so that the deck has something to show", async () => {
    const code = commented(true);
    await site();
    await click(/Primeira vez aqui/);
    expect(location.hash).toContain(code);
  });

  it("does not choose the example by comments that are not published", async () => {
    const code = commented(false);
    await site();
    await click(/Primeira vez aqui/);
    expect(location.hash).not.toContain(code);
  });

  it("does not choose the week of the first screen by the comments", async () => {
    const code = commented(true);
    await site();
    await click(/Ver esta semana/);
    expect(location.hash).toContain("d=");
    expect(location.hash).not.toContain(code);
  });

  it("says the examples were lent only when they are on the list", async () => {
    const lent = () => screen.queryByText(/Deixamos algumas de exemplo/);
    await site();
    await click(/Primeira vez aqui/);
    await click("Próximo");
    expect(lent()).toBeTruthy();
    await click("Sair");
    const code = sample("offering").courses[0].code;
    cleanup();
    await site(`/#d=${code}&s=disciplinas`);
    await click("Conhecer o site");
    await click("Próximo");
    expect(steps()?.textContent).toBe(`2 de ${STEPS.length}`);
    expect(lent()).toBeNull();
  });

  /** The step about the campuses, with the buttons it frames. */
  async function campusStep() {
    await click(/Primeira vez aqui/);
    await click("Próximo");
    await click("Próximo");
    const framed = await waitFor(() => {
      const found = document.querySelector<HTMLElement>("[data-tour-on]");
      expect(found).toBeTruthy();
      return found!;
    });
    return async (campus: RegExp) => {
      fireEvent.click(within(framed).getByRole("button", { name: campus }));
      await settle();
    };
  }
  const wanted = () => /d=([^&]+)/.exec(location.hash)?.[1];
  const deckShown = () =>
    screen.findByRole("heading", { name: /guardaria esta semana/ });

  it("tells of the campuses and the equivalents right after the wish", async () => {
    await site();
    await campusStep();
    expect(STEPS.length).toBeLessThanOrEqual(7);
    expect(steps()?.textContent).toBe(`3 de ${STEPS.length}`);
    expect(
      screen.getByRole("heading", {
        name: "Em quais campi você aceita aulas?",
      }),
    ).toBeTruthy();
    const card = screen.getByRole("region", { name: STEPS[2].title });
    expect(card.textContent).toMatch(/equivalente/i);
  });

  it("lends another example to who leaves the campus of the first one", async () => {
    await site();
    const press = await campusStep();
    const first = wanted();
    await press(/Darcy Ribeiro/);
    expect(wanted()).toBe(first);
    await press(/Gama/);
    expect(wanted()).toBeTruthy();
    expect(wanted()).not.toBe(first);
    await click("Próximo");
    await click("Próximo");
    expect(await deckShown()).toBeTruthy();
    await click("Sair");
    expect(location.hash).not.toContain("d=");
    expect(location.hash).toContain("c=darcy-ribeiro");
  });

  it("keeps a course of the example that became optional when the campus changes", async () => {
    await site();
    await click(/Primeira vez aqui/);
    await click("Próximo");
    await click(/: obrigatória$/);
    const changed = wanted();
    expect(changed).toContain("~");
    await click("Próximo");
    await click(/^Darcy Ribeiro/);
    await click(/^Gama/);
    expect(location.hash).toContain("c=darcy-ribeiro");
    expect(wanted()).toBe(changed);
    await click("Sair");
    expect(wanted()).toBe(changed);
  });

  it("tries another example at each change of campus until one fits, and only then", async () => {
    // Nothing in the sample is at Planaltina.
    await site("/#c=gama.planaltina");
    const press = await campusStep();
    const first = wanted();
    await press(/Gama/);
    expect(wanted()).toBe(first);
    vi.mocked(exampleWeek).mockClear();
    await click("Próximo");
    await click("Voltar");
    expect(exampleWeek).not.toHaveBeenCalled();
    await click(/^Darcy Ribeiro/);
    expect(exampleWeek).toHaveBeenCalledTimes(1);
    expect(wanted()).toBeTruthy();
    expect(wanted()).not.toBe(first);
    await click("Próximo");
    await click("Próximo");
    expect(await deckShown()).toBeTruthy();
  });

  it("never changes the student's own courses when the campus changes", async () => {
    const code = sample("offering").courses[0].code;
    await site(`/#d=${code}&s=disciplinas`);
    await click("Conhecer o site");
    await click("Próximo");
    await click("Próximo");
    await click(/^Darcy Ribeiro/);
    await click(/^Gama/);
    expect(wanted()).toBe(code);
  });

  it("moves a path already on screen to the deck", async () => {
    await site();
    await click(/Primeira vez aqui/);
    const deck = STEPS.findIndex((step) => step.deck);
    for (let i = 0; i < deck - 1; i++) await click("Próximo");
    await click("Achar a grade");
    expect(
      screen.queryByRole("heading", { name: /guardaria esta semana/ }),
    ).toBeNull();
    await click("Próximo");
    expect(
      await screen.findByRole("heading", { name: /guardaria esta semana/ }),
    ).toBeTruthy();
  });

  it("opens the path on the deck at its step", async () => {
    await site();
    await click(/Primeira vez aqui/);
    const deck = STEPS.findIndex((step) => step.deck);
    for (let i = 0; i < deck; i++) await click("Próximo");
    expect(
      await screen.findByRole("heading", { name: /guardaria esta semana/ }),
    ).toBeTruthy();
  });
});
