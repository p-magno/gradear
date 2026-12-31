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
import { curricula, sampleOf, withUnits } from "../entry/world";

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

/** Cálculo 2 asks for a course the sample offers, so that a week can open it. */
const file = {
  ...curricula,
  curricula: curricula.curricula.map((curriculum) => ({
    ...curriculum,
    courses: curriculum.courses.map((course: { code: string }) =>
      course.code === "MAT0026"
        ? { ...course, prerequisites: [["FGA0108"]] }
        : course,
    ),
  })),
};
const termFile = {
  sample: true,
  offering: withUnits,
  reviews: [sampleOf("reviews-undb")],
};
/** The term always opens; the curricula, only when the test says so. */
function serve(answer: "file" | "down") {
  const fetch = vi.fn(async (url: string) => {
    if (!url.includes("curricula")) {
      return { ok: true, status: 200, json: async () => termFile };
    }
    if (answer === "down") throw new TypeError("offline");
    return { ok: true, status: 200, json: async () => file };
  });
  vi.stubGlobal("fetch", fetch);
  return () => fetch.mock.calls.filter(([url]) => url.includes("curricula"));
}

async function open(hash: string, record?: object) {
  if (record) {
    window.localStorage.setItem("gradear.transcript", JSON.stringify(record));
  }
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

const row = () => screen.getByText("Libera disciplinas").closest("li")!;

it("asks for the course before the criterion counts, and reads no curriculum", async () => {
  const asked = serve("file");
  await open("/#d=FGA0108&s=prioridades");
  expect(row().textContent).toContain(
    "ainda não conta: escolha o seu curso em “Meu curso”",
  );
  expect(requests.at(-1)?.context.locked).toEqual([]);
  expect(requests.at(-1)?.weights.unlocks).toBe(0);
  expect(asked()).toHaveLength(0);
});

it("sends to the search what the chosen course still has locked", async () => {
  serve("file");
  await open("/#d=FGA0108&m=6360-2&s=prioridades");
  expect(requests.at(-1)?.context.locked).toEqual([[["FGA0108"]]]);
  expect(requests.at(-1)?.weights.unlocks).toBeGreaterThan(0);
  expect(row().textContent).not.toContain("ainda não conta");
});

it("takes the course from the transcript", async () => {
  serve("file");
  await open("/#d=FGA0108&s=prioridades", {
    passed: ["MAT0025"],
    direct: ["MAT0025"],
    pending: ["MAT0026"],
    names: {},
    curriculum: "6360/2",
  });
  expect(requests.at(-1)?.context.locked).toEqual([[["FGA0108"]]]);
});

it("says so when nothing left waits for a prerequisite", async () => {
  serve("file");
  await open("/#d=FGA0157&m=6360-2&s=prioridades", {
    passed: ["FGA0108"],
    direct: ["FGA0108"],
    pending: [],
    names: {},
  });
  expect(row().textContent).toContain(
    "ainda não conta: nenhuma obrigatória espera pré-requisito",
  );
  expect(requests.at(-1)?.weights.unlocks).toBe(0);
});

it("stays neutral when the curricula cannot be read", async () => {
  serve("down");
  await open("/#d=FGA0108&m=6360-2&s=prioridades");
  expect(requests.at(-1)?.weights.unlocks).toBe(0);
  expect(requests).toHaveLength(1);
});

it("explains the score with the courses it opens", async () => {
  serve("file");
  await open("/#d=FGA0108&m=6360-2&s=semana");
  fireEvent.click(screen.getByRole("button", { name: /De onde vem a nota/ }));
  const dialog = within(screen.getByRole("dialog"));
  expect(dialog.getByText("Libera 1 de 1 disciplina para depois")).toBeTruthy();
});
