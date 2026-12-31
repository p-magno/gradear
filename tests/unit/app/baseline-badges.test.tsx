// @vitest-environment jsdom
import { cleanup, fireEvent, screen, within } from "@testing-library/react";
import { renderPlanner as render } from "../../fixtures/render-planner";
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

function stubTermAndChanges(
  term: unknown,
  changes: unknown | "fail" | "broken-json",
) {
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
      if (changes === "broken-json") {
        return new Response("{ broken json", {
          status: 200,
          headers: { "content-type": "application/json" },
        });
      }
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

  it("still renders schedules normally with no badges when changes.json fails or has broken JSON", async () => {
    for (const answer of ["fail", "broken-json"] as const) {
      window.history.replaceState(
        null,
        "",
        "/#d=FGA0001&c=gama&s=semana&a=FGA0001-01",
      );
      stubTermAndChanges(term, answer);
      render(<Planner spawn={spawn} />);
      expect(
        await screen.findByRole("heading", { name: "Sua semana" }),
      ).toBeTruthy();
      expect(screen.queryByText(/depois de/i)).toBeNull();
      cleanup();
    }
  });

  it("uses offering.collectedAt (not a newer changes.at) in footnote and lost-section notice", async () => {
    const partialTerm = rawTerm(
      rawList(
        {
          FGA0001: {
            name: "ESTRUTURAS DE DADOS 1",
            sections: { "01": "24M12", "02": "35T23" },
          },
        },
        "2026-12-19",
      ),
    );
    window.history.replaceState(
      null,
      "",
      "/#d=FGA0001&c=gama&s=semana&a=FGA0001-02&f=FGA0001-09",
    );
    stubTermAndChanges(partialTerm, {
      version: 1,
      term: "2027.1",
      at: "2027-01-18",
      courses: {
        FGA0001: {
          since: "2026-12-19",
          opened: ["02"],
          gone: { "09": "ter e qui 10:00–11:50" },
        },
      },
    });
    render(<Planner spawn={spawn} />);
    const region = await screen.findByRole("region", { name: "Grade aberta" });
    expect(
      await within(region).findByText(/abriu depois de 19\/12/i),
    ).toBeTruthy();
    expect(within(region).getByText(/19\/12\/2026/)).toBeTruthy();
    expect(within(region).queryByText(/18\/01\/2027/)).toBeNull();
    expect(
      screen.getByText(/turma 09.*saiu da lista depois de 19\/12/i),
    ).toBeTruthy();
  });

  it("uses honest wording for placed and unplaced sections (hours or time)", async () => {
    const withUnplaced = rawTerm(
      rawList(
        {
          FGA0001: {
            name: "ESTRUTURAS DE DADOS 1",
            sections: { "01": "24M12", "08": "" },
          },
        },
        "2027-01-18",
      ),
    );
    window.history.replaceState(
      null,
      "",
      "/#d=FGA0001&c=gama&s=semana&a=FGA0001-01&f=FGA0001-08",
    );
    stubTermAndChanges(withUnplaced, {
      version: 1,
      term: "2027.1",
      at: "2027-01-18",
      courses: {
        FGA0001: {
          since: "2026-12-19",
          opened: ["01"],
          placed: ["01"],
          unplaced: { "08": "ter e qui 10:00–11:50" },
        },
      },
    });
    render(<Planner spawn={spawn} />);
    const region = await screen.findByRole("region", { name: "Grade aberta" });
    expect(
      await within(region).findByText(
        /já existia e agora entra nas grades.*depois de 19\/12/i,
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        /turma 08.*sem o horário ou a carga horária, e não entra nas grades/i,
      ),
    ).toBeTruthy();
  });

  it("silences stale changes.json entries that disagree with the loaded offering", async () => {
    window.history.replaceState(
      null,
      "",
      "/#d=FGA0001,MAT0025&c=gama&s=semana&a=FGA0001-01.MAT0025-01&f=FGA0001-01",
    );
    stubTermAndChanges(term, {
      version: 1,
      term: "2027.1",
      at: "2027-01-18",
      courses: {
        FGA0001: {
          since: "2026-12-19",
          // 01 actually exists in offering with 24M12 (seg e qua 08:00–09:50)
          gone: { "01": "seg e qua 08:00–09:50" },
          moved: { "01": "seg e qua 08:00–09:50" },
        },
        // Valid entry to prove changes.json actually loaded and was reconciled
        MAT0025: {
          since: "2026-12-21",
          opened: ["01"],
        },
      },
    });
    render(<Planner spawn={spawn} />);
    const region = await screen.findByRole("region", { name: "Grade aberta" });
    expect(
      await within(region).findByText(/abriu depois de 21\/12/i),
    ).toBeTruthy();
    expect(screen.queryByText(/saiu da lista/i)).toBeNull();
    expect(screen.queryByText(/horário mudou/i)).toBeNull();
  });

  it("hides LostSavedNotice while SectionNotice already reports that section, and shows it after Entendi", async () => {
    // Returning visitor: localStorage has FGA0001-09 from 2026-12-19
    localStorage.setItem(
      "gradear.seen",
      JSON.stringify({
        version: 1,
        term: "2027.1",
        courses: {
          FGA0001: {
            at: "2026-12-19",
            name: "Estruturas de Dados 1",
            unit: "FCTE",
            sections: { "01": "3.0.3.0.0.0", "09": "0.c0.0.c0.0.0" },
          },
        },
      }),
    );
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
          opened: ["01", "02"],
          gone: { "09": "ter e qui 14:00–15:50" },
        },
      },
    });
    render(<Planner spawn={spawn} />);
    const topCard = await screen.findByRole("region", {
      name: "O que mudou nas turmas",
    });
    expect(topCard.textContent).toContain("turma 09");
    // Wait until changes.json has loaded (opened badge visible in Codes)
    expect(
      (await screen.findAllByText(/abriu depois de 19\/12/i)).length,
    ).toBeGreaterThan(0);
    // While the top card is talking about turma 09, LostSavedNotice must not duplicate it
    expect(screen.queryByText(/saiu da lista depois de 19\/12/i)).toBeNull();

    // After clicking "Entendi", the top card closes and LostSavedNotice takes over
    fireEvent.click(within(topCard).getByRole("button", { name: "Entendi" }));
    expect(
      screen.queryByRole("region", { name: "O que mudou nas turmas" }),
    ).toBeNull();
    expect(
      await screen.findByText(/turma 09.*saiu da lista depois de 19\/12/i),
    ).toBeTruthy();
  });

  it("shows LostSavedNotice when SectionNotice is hidden by away state after Ver e aceitar", async () => {
    const withEquivalent = rawTerm(
      rawList(
        {
          FGA0001: {
            name: "ESTRUTURAS DE DADOS 1",
            sections: { "01": "24M12" },
          },
          FGA0002: {
            name: "ALGORITMOS EQUIVALENTE",
            sections: { "01": "35T23" },
          },
        },
        "2027-01-18",
      ),
      {
        FGA0003: { equivalents: [["FGA0002"]] },
      },
    );
    localStorage.setItem(
      "gradear.seen",
      JSON.stringify({
        version: 1,
        term: "2027.1",
        courses: {
          FGA0001: {
            at: "2026-12-19",
            name: "Estruturas de Dados 1",
            unit: "FCTE",
            sections: { "01": "3.0.3.0.0.0", "09": "0.c0.0.c0.0.0" },
          },
          FGA0002: {
            at: "2026-12-19",
            name: "Algoritmos Equivalente",
            unit: "FCTE",
            sections: {},
          },
          FGA0003: {
            at: "2026-12-19",
            name: "Disciplina Sem Turma",
            unit: "FCTE",
            sections: {},
          },
        },
      }),
    );
    window.history.replaceState(
      null,
      "",
      "/#d=FGA0001,FGA0003&c=gama&s=pronta&a=FGA0001-09&f=FGA0001-09",
    );
    stubTermAndChanges(withEquivalent, {
      version: 1,
      term: "2027.1",
      at: "2027-01-18",
      courses: {
        FGA0001: {
          since: "2026-12-19",
          opened: ["01"],
          gone: { "09": "ter e qui 14:00–15:50" },
        },
      },
    });
    render(<Planner spawn={spawn} />);
    const topCard = await screen.findByRole("region", {
      name: "O que mudou nas turmas",
    });
    expect(
      (await screen.findAllByText(/abriu depois de 19\/12/i)).length,
    ).toBeGreaterThan(0);
    // Card is visible -> LostSavedNotice is hidden for turma 09
    expect(screen.queryByText(/saiu da lista depois de 19\/12/i)).toBeNull();

    // Clicking "Ver e aceitar" sets away=true (hiding the top card without marking read)
    fireEvent.click(
      within(topCard).getByRole("button", { name: "Ver e aceitar" }),
    );
    expect(
      screen.queryByRole("region", { name: "O que mudou nas turmas" }),
    ).toBeNull();
    // Navigate back to a screen with Notices/Ready where LostSavedNotice renders
    fireEvent.click(screen.getByRole("button", { name: "Grade escolhida" }));
    expect(
      await screen.findByText(/turma 09.*saiu da lista depois de 19\/12/i),
    ).toBeTruthy();
  });

  it("gives CourseChangeBadge a distinct background from both selected (bg-accent-soft) and unselected (bg-surface) rows", async () => {
    window.history.replaceState(null, "", "/#d=FGA0001&c=gama&s=disciplinas");
    stubTermAndChanges(term, {
      version: 1,
      term: "2027.1",
      at: "2027-01-18",
      courses: {
        FGA0001: { since: "2026-12-19", opened: ["01"] },
      },
    });
    render(<Planner spawn={spawn} />);
    const chosenList = await screen.findByRole("list", {
      name: "Disciplinas escolhidas",
    });
    const badge = await within(chosenList).findByText(
      /abriu turma depois de 19\/12/i,
    );
    const row = badge.closest("li");
    expect(row?.className).toContain("bg-accent-soft");
    expect(badge.className).not.toContain("bg-accent-soft");
    expect(badge.className).not.toContain("bg-surface");
    expect(badge.className).toContain("bg-other-soft");
  });
});
