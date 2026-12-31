// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  renderHook,
  screen,
  waitFor,
} from "@testing-library/react";
import { renderPlanner as render } from "../../../fixtures/render-planner";
import { readFileSync } from "node:fs";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { Planner } from "../../../../src/app/planner/planner";
import {
  setTour,
  useTourOn,
  useTourState,
} from "../../../../src/app/tour/state";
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
const button = (name: string | RegExp) =>
  screen.queryAllByRole("button", { name })[0];
async function site(hash = "/") {
  window.history.replaceState(null, "", hash);
  render(<Planner spawn={spawn} />);
  // The offer has arrived once the tour can be asked for.
  await waitFor(() =>
    expect(button(/Primeira vez aqui|Conhecer o site/)).toBeTruthy(),
  );
}
const click = async (name: string | RegExp) => {
  await waitFor(() => expect(button(name)).toBeTruthy());
  fireEvent.click(button(name));
  await act(async () => {});
};
const param = (key: string) =>
  new URLSearchParams(location.hash.slice(1)).get(key);
const chosen = () => param("d")?.split(",") ?? [];
/** More than any tour has steps, or any example has courses: no loop runs for ever. */
const LIMIT = 30;
const toTheEnd = async () => {
  for (let i = 0; i < LIMIT && button("Próximo"); i++) await click("Próximo");
};
/** Goes on until the list of chosen courses is on screen. */
const toTheList = async () => {
  for (let i = 0; i < LIMIT && !button(/^Tirar /); i++) await click("Próximo");
};
const removeAll = async () => {
  for (let i = 0; i < LIMIT && button(/^Tirar /); i++) await click(/^Tirar /);
};
const showModal = HTMLDialogElement.prototype.showModal;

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
afterEach(() => {
  cleanup();
  setTour(null);
  HTMLDialogElement.prototype.showModal = showModal;
  vi.unstubAllGlobals();
});

// Each test walks the whole site: more than the default 5 s on a busy machine.
describe("the courses of the tour", { timeout: 20_000 }, () => {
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
    await click("Sair");
    expect(chosen()).toEqual(own);
  });

  it("can all be removed and the tour still reaches its end", async () => {
    await site();
    await click(/Primeira vez aqui/);
    await toTheList();
    await removeAll();
    await toTheEnd();
    expect(chosen()).toEqual([]);
    const { result } = renderHook(() => useTourState());
    expect(result.current?.step).toBe(STEPS.length - 1);
  });
});

describe("leaving a tour that lent nothing", () => {
  it("stays on the screen the student is on", async () => {
    const code = sample("offering").courses[0].code;
    await site(`/#d=${code}&s=disciplinas`);
    await click("Conhecer o site");
    await click("Pesos");
    const screenBefore = param("s");
    expect(screenBefore).not.toBe("inicio");
    await click("Sair");
    expect(param("s")).toBe(screenBefore);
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
