// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { Planner } from "../../../../src/app/planner/planner";
import { type PlanRequest, plan } from "../../../../src/planner/plan";
import { publishCatalog } from "../../../../scripts/publish-catalog.mts";

const sampleOf = (name: string) =>
  JSON.parse(readFileSync(`data/sample/${name}.json`, "utf8"));
const catalogFile = sampleOf("catalog");
const reviews = [sampleOf("reviews-undb")];

/** The sample as the build publishes it, with changes for one case. */
function term(change?: {
  catalog?: (file: typeof catalogFile) => void;
  only?: string;
}) {
  const file = structuredClone(catalogFile);
  change?.catalog?.(file);
  const offering = sampleOf("offering");
  if (change?.only) {
    offering.courses = offering.courses
      .map((c: { sections: { campus: string }[] }) => ({
        ...c,
        sections: c.sections.filter((s) => s.campus === change.only),
      }))
      .filter((c: { sections: unknown[] }) => c.sections.length > 0);
  }
  return { sample: true, ...publishCatalog(offering, file), reviews };
}
function serve(body: unknown) {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue({ ok: true, status: 200, json: async () => body }),
  );
}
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
async function open(hash: string) {
  window.history.replaceState(null, "", `/${hash}`);
  render(<Planner spawn={spawn} />);
  await screen.findByRole("navigation", { name: "Principal" });
  await act(async () => undefined);
}
const menu = () => within(screen.getByRole("complementary", { name: "Menu" }));

beforeEach(() => serve(term()));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

const both = "d=FGA0073,FGA0071";

describe("the menu and the course list", () => {
  it("shows Equivalências only when a chosen course has an alternative in the catalogue", async () => {
    await open("#d=FGA0313");
    expect(menu().queryByRole("button", { name: "Equivalências" })).toBeNull();
    cleanup();
    await open(`#${both}`);
    expect(menu().getByRole("button", { name: "Equivalências" })).toBeTruthy();
  });
  it("says under the course that it is also given elsewhere, and only when there are sections", async () => {
    await open(`#${both}&s=disciplinas`);
    const lines = screen.getAllByText(
      "Também dá no Darcy: Circuitos Digitais, 3 turmas",
    );
    expect(lines).toHaveLength(2);
    cleanup();
    await open("#d=FGA0146&s=disciplinas");
    expect(screen.queryByText(/Também dá/)).toBeNull();
  });
  it("takes the line to the panel", async () => {
    await open(`#${both}&s=disciplinas`);
    fireEvent.click(
      screen.getAllByRole("button", { name: /Ver equivalências/ })[0],
    );
    expect(window.location.hash).toContain("s=equivalentes");
  });
});

describe("the panel", () => {
  it("shows the alternative with where it is, what it counts for and the source", async () => {
    await open(`#${both}&s=equivalentes`);
    expect(
      screen.getByText(
        "Circuitos Digitais · CIC0094 · Darcy Ribeiro · 3 turmas",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Vale por Eletrônica Digital 1 e Prática de Eletrônica Digital 1.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(/Universidade de Brasília, Dados Abertos/),
    ).toBeTruthy();
    expect(screen.getByText(/CC BY/)).toBeTruthy();
    expect(screen.getByText(/28\/03\/2022/)).toBeTruthy();
    expect(
      screen.getByText(/confira no SIGAA antes de se matricular/i),
    ).toBeTruthy();
  });
  it("warns about the travel time, then accepts, adds the campus and can take it back", async () => {
    await open(`#${both}&s=equivalentes`);
    expect(screen.getByText(/90 minutos por deslocamento/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Aceitar Circuitos/ }));
    expect(window.location.hash).toContain("q=CIC0094");
    expect(window.location.hash).toContain("c=gama.darcy-ribeiro");
    fireEvent.click(screen.getByRole("button", { name: /^Tirar Circuitos/ }));
    expect(window.location.hash).not.toContain("q=");
  });
  it("accepting for a pending course puts it on the list as 'Se couber'", async () => {
    localStorage.setItem(
      "gradear.transcript",
      JSON.stringify({
        passed: [],
        pending: ["FGA0073"],
        direct: [],
        names: {},
      }),
    );
    await open("#d=FGA0313&s=equivalentes");
    fireEvent.click(screen.getByRole("button", { name: /^Aceitar Circuitos/ }));
    expect(window.location.hash).toContain("FGA0073~");
  });
  it("says there is no section this term, without a button", async () => {
    await open("#d=FGA0146&s=equivalentes");
    expect(screen.getByText("Sem turma neste período.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Aceitar/ })).toBeNull();
  });
  it("names the prerequisite that is missing, without a button", async () => {
    localStorage.setItem(
      "gradear.transcript",
      JSON.stringify({
        passed: ["FGA0001"],
        pending: [],
        direct: ["FGA0001"],
        names: {},
      }),
    );
    await open("#d=FGA0157&s=equivalentes");
    expect(screen.getByText(/Antes, curse MAT0025 · Cálculo 1/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Aceitar/ })).toBeNull();
  });
  it("shows the prerequisites when no transcript was read", async () => {
    await open("#d=FGA0157&s=equivalentes");
    expect(screen.getByText(/Pede MAT0025 · Cálculo 1/)).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /^Aceitar Estatística/ }),
    ).toBeTruthy();
  });
  it("only shows two courses that count together", async () => {
    await open("#d=FGA0108&s=equivalentes");
    expect(screen.getByText(/Só vale com as duas juntas/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Aceitar/ })).toBeNull();
  });
  it("accepts unknown prerequisites only after the student confirms them", async () => {
    serve(
      term({
        catalog: (file) => {
          const circuits = file.components.find(
            (c: { code: string }) => c.code === "CIC0094",
          );
          circuits.prerequisites = null;
        },
      }),
    );
    await open(`#${both}&s=equivalentes`);
    const accept = screen.getByRole("button", {
      name: /^Aceitar Circuitos/,
    }) as HTMLButtonElement;
    expect(accept.disabled).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: /Conferi no SIGAA/ }));
    expect(accept.disabled).toBe(false);
  });
  it("explains that other units are not loaded yet when only the FCTE is published", async () => {
    serve(term({ only: "gama" }));
    await open(`#${both}&s=equivalentes`);
    expect(
      screen.getByText(/turmas de outras unidades ainda não foram carregadas/),
    ).toBeTruthy();
    expect(
      screen.getAllByText("Sem turma neste período.").length,
    ).toBeGreaterThan(0);
  });
});

describe("with an alternative accepted", () => {
  const accepted = `#${both}&q=CIC0094&c=gama.darcy-ribeiro`;
  it("lists schedules with the alternative standing in for both courses", async () => {
    await open(`${accepted}&s=grades`);
    const list = await screen.findByRole("list", { name: "Melhores grades" });
    expect(within(list).getAllByText(/no lugar de/).length).toBeGreaterThan(0);
    expect(
      within(list).getAllByText(
        /Circuitos Digitais no lugar de Eletrônica Digital 1 e Prática de Eletrônica Digital 1/,
      ).length,
    ).toBeGreaterThan(0);
  });
  it("opens a chosen schedule with the alternative and its SIGAA code", async () => {
    await open(`${accepted}&s=pronta&a=CIC0094-01`);
    expect(await screen.findByText("CIC0094 · Turma 01")).toBeTruthy();
    expect(screen.getAllByText("Circuitos Digitais").length).toBeGreaterThan(0);
  });
  it("does not call the courses it replaces missing or stranded", async () => {
    serve(term({ only: "darcy-ribeiro" }));
    await open(`#${both}&s=caminho`);
    expect(await screen.findByText(/Sem turma em 2027.1/)).toBeTruthy();
    cleanup();
    await open(`${accepted}&s=caminho`);
    await act(async () => undefined);
    expect(screen.queryByText(/Sem turma em 2027.1/)).toBeNull();
  });
});
