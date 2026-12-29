// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { travelMinutes } from "../../../src/adapters/unb/campus";
import { Planner } from "../../../src/app/planner/planner";
import { type PlanRequest, plan } from "../../../src/planner/plan";
import { rawList, rawTerm } from "../../fixtures/class-list";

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

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

function stubTermAndChanges(term: unknown, changes: unknown | "fail") {
  vi.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.includes("/data/term.json")) {
      return new Response(JSON.stringify(term), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    if (url.includes("/data/changes.json")) {
      if (changes === "fail") return new Response("missing", { status: 404 });
      return new Response(JSON.stringify(changes), {
        status: 200,
        headers: { "content-type": "application/json" },
      });
    }
    return new Response("not found", { status: 404 });
  });
}

describe("baseline change badges on a clean browser", () => {
  const term = rawTerm(
    rawList(
      {
        FGA0001: {
          name: "ESTRUTURAS DE DADOS 1",
          sections: { "01": "24M12", "02": "35T23" },
        },
        MAT0025: {
          name: "CÁLCULO 1",
          unit: "MAT",
          sections: { "01": "46N12" },
        },
      },
      "2027-01-18",
    ),
  );

  it("shows opened and moved badges with each unit's baseline day on the first visit, without localStorage", async () => {
    window.history.replaceState(
      null,
      "",
      "/#d=FGA0001,MAT0025&c=gama&s=semana&a=FGA0001-02.MAT0025-01",
    );
    stubTermAndChanges(term, {
      version: 1,
      term: "2027.1",
      at: "2027-01-18",
      courses: {
        FGA0001: { since: "2026-12-19", opened: ["02"] },
        MAT0025: {
          since: "2026-12-21",
          moved: { "01": "seg e qua 08:00–09:50" },
        },
      },
    });
    expect(localStorage.length).toBe(0);
    render(<Planner spawn={spawn} />);
    const region = await screen.findByRole("region", { name: "Grade aberta" });
    expect(
      await within(region).findByText(/abriu depois de 19\/12/i),
    ).toBeTruthy();
    expect(
      await within(region).findByText(/horário mudou depois de 21\/12/i),
    ).toBeTruthy();
    expect(within(region).getByText(/era seg e qua 08:00–09:50/i)).toBeTruthy();
    expect(within(region).getByText(/18\/01\/2027/)).toBeTruthy();
    expect(within(region).getByText(/não é em tempo real/i)).toBeTruthy();
    // No second top notice card
    expect(
      screen.queryByRole("region", { name: "O que mudou nas turmas" }),
    ).toBeNull();
  });

  it("shows a discreet notice when a section from a shared link or pin left the list", async () => {
    window.history.replaceState(
      null,
      "",
      "/#d=FGA0001&c=gama&s=pronta&a=FGA0001-09&f=FGA0001-09",
    );
    stubTermAndChanges(term, {
      version: 1,
      term: "2027.1",
      at: "2027-01-18",
      courses: {
        FGA0001: {
          since: "2026-12-19",
          gone: { "09": "seg e qua 10:00–11:50" },
        },
      },
    });
    render(<Planner spawn={spawn} />);
    expect(
      await screen.findByText(/turma 09.*saiu da lista depois de 19\/12/i),
    ).toBeTruthy();
  });

  it("still renders schedules normally with no badges when changes.json fails or is invalid", async () => {
    window.history.replaceState(
      null,
      "",
      "/#d=FGA0001&c=gama&s=semana&a=FGA0001-01",
    );
    stubTermAndChanges(term, "fail");
    render(<Planner spawn={spawn} />);
    expect(
      await screen.findByRole("heading", { name: "Sua semana" }),
    ).toBeTruthy();
    expect(screen.queryByText(/depois de/i)).toBeNull();
  });
});
