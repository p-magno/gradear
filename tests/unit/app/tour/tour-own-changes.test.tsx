// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
} from "@testing-library/react";
import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { Planner } from "../../../../src/app/planner/planner";
import { setTour, useTourOn } from "../../../../src/app/tour/state";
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
const button = (name: string | RegExp) =>
  screen.queryAllByRole("button", { name })[0];
const click = async (name: string | RegExp) => {
  fireEvent.click(screen.getAllByRole("button", { name })[0]);
  await settle();
};
const chosen = () =>
  new URLSearchParams(location.hash.slice(1)).get("d")?.split(",") ?? [];
const toTheEnd = async () => {
  while (button("Próximo")) await click("Próximo");
};
/** Goes on until the list of chosen courses is on screen. */
const toTheList = async () => {
  while (!button(/^Tirar /)) await click("Próximo");
};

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
  if (button("Sair")) await click("Sair");
  cleanup();
  vi.unstubAllGlobals();
});

describe("the courses of the tour", () => {
  it("are lent as mandatory, so that the weeks shown have them all", async () => {
    await site();
    await click(/Primeira vez aqui/);
    expect(chosen().length).toBeGreaterThan(0);
    expect(chosen().filter((code) => code.endsWith("~"))).toEqual([]);
  });

  it("stay the student's once the student changed the list", async () => {
    await site();
    await click(/Primeira vez aqui/);
    await toTheList();
    const before = chosen().length;
    await click(/^Tirar /);
    const own = chosen();
    expect(own).toHaveLength(before - 1);
    await toTheEnd();
    expect(button("Ficar com o exemplo")).toBeUndefined();
    await click("Sair");
    expect(chosen()).toEqual(own);
  });

  it("can all be removed and the tour still reaches its end", async () => {
    await site();
    await click(/Primeira vez aqui/);
    await toTheList();
    while (button(/^Tirar /)) await click(/^Tirar /);
    await toTheEnd();
    expect(chosen()).toEqual([]);
    expect(button("Sair")).toBeTruthy();
  });
});

describe("leaving a tour that lent nothing", () => {
  it("stays on the screen the student is on", async () => {
    const code = sample("offering").courses[0].code;
    await site(`/#d=${code}&s=disciplinas`);
    await click("Conhecer o site");
    const screenBefore = new URLSearchParams(location.hash.slice(1)).get("s");
    await click("Sair");
    expect(new URLSearchParams(location.hash.slice(1)).get("s")).toBe(
      screenBefore,
    );
  });
});

describe("who listens to the tour", () => {
  it("hears it start and end", () => {
    const { result } = renderHook(() => useTourOn());
    expect(result.current).toBe(false);
    act(() => setTour({ step: 0, before: null, lent: "" }));
    expect(result.current).toBe(true);
    act(() => setTour(null));
    expect(result.current).toBe(false);
  });

  it("is told there is none while the page is rendered on the server", () => {
    function Probe() {
      return <>{useTourOn() ? "on" : "off"}</>;
    }
    setTour({ step: STEPS.length - 1, before: null, lent: "" });
    expect(renderToString(<Probe />)).toBe("off");
    setTour(null);
  });
});
