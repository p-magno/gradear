// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { Planner } from "../../../../src/app/planner/planner";
import { STEPS } from "../../../../src/app/tour/steps";
import { type PlanRequest, plan } from "../../../../src/planner/plan";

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
    await click("Próximo");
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
    expect(location.hash).toContain("s=disciplinas");
    expect(steps()?.textContent).toBe(`1 de ${STEPS.length}`);
  });
});
