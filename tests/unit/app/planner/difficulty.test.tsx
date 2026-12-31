// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { renderPlanner as render } from "../../../fixtures/render-planner";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { Planner } from "../../../../src/app/planner/planner";
import { type PlanRequest, plan } from "../../../../src/planner/plan";
import { withUnits } from "../entry/world";

/** Every request, copied as `postMessage` copies it on the way to the Web Worker. */
let requests: PlanRequest[] = [];
function spawn(): Worker {
  const worker = {
    onmessage: null as ((event: { data: unknown }) => void) | null,
    terminate: () => undefined,
    postMessage: (sent: PlanRequest) => {
      const request = structuredClone(sent);
      requests.push(request);
      queueMicrotask(() =>
        worker.onmessage?.({ data: plan(request, travelMinutes) }),
      );
    },
  };
  return worker as unknown as Worker;
}

const official = {
  course: "FGA0108",
  professor: null,
  students: 100,
  passed: 40,
  provisional: false,
};
async function open(
  rates: readonly object[],
  hash: string,
  percentages: readonly object[] = [],
) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({
      ok: true,
      status: 200,
      json: async () => ({
        sample: true,
        offering: withUnits,
        reviews: [],
        passRates: {
          schemaVersion: 1,
          collectedAt: "2026-12-24",
          rates,
          percentages,
        },
      }),
    })),
  );
  window.history.replaceState(null, "", hash);
  render(<Planner spawn={spawn} />);
  await screen.findByRole("navigation", { name: "Principal" });
  await act(async () => undefined);
  await act(async () => undefined);
}

beforeEach(() => {
  requests = [];
  HTMLDialogElement.prototype.showModal ??= function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.removeAttribute("open");
  };
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

it("sends to the search the official rate of the wanted courses, and no other", async () => {
  await open(
    [official, { ...official, course: "FGA0157" }],
    "/#d=FGA0108&s=prioridades",
  );
  const { context, weights } = requests.at(-1)!;
  expect([...context.passRates.keys()]).toEqual(["FGA0108"]);
  expect(context.passRates.get("FGA0108")).toMatchObject({
    students: 100,
    passed: 40,
  });
  expect(weights.difficultyBalance).toBeGreaterThan(0);
});

it("explains the score with the hard course", async () => {
  await open([official], "/#d=FGA0108&s=semana");
  fireEvent.click(screen.getByRole("button", { name: /De onde vem a nota/ }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText("1 de 1 disciplina é difícil")).toBeTruthy();
});

it.each([
  ["of a professor", { professor: "DOCENTE" }],
  [
    "of a professor, still provisional",
    { professor: "DOCENTE", provisional: true, usualSeats: 100 },
  ],
  ["of the course, but provisional", { provisional: true, usualSeats: 100 }],
])("leaves out of the criterion a rate %s", async (_, changes) => {
  await open([{ ...official, ...changes }], "/#d=FGA0108&s=prioridades");
  expect(requests.at(-1)?.weights.difficultyBalance).toBe(0);
});

it("leaves out of the criterion the percentages without the number of students", async () => {
  const failed = {
    course: "FGA0108",
    measure: "failed",
    source: "pedido 1",
    terms: [{ term: "2025.1", percent: 90 }],
  };
  await open([], "/#d=FGA0108&s=prioridades", [failed]);
  const { context, weights } = requests.at(-1)!;
  expect(context.passRates.size).toBe(0);
  expect(weights.difficultyBalance).toBe(0);
});
