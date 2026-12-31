// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { renderPlanner as render } from "../../../fixtures/render-planner";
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
  verified?: unknown;
  only?: string;
}) {
  const file = structuredClone(catalogFile);
  change?.catalog?.(file);
  const offering = sampleOf("offering");
  if (change?.only) {
    offering.courses = offering.courses.filter((c: { code: string }) =>
      c.code.startsWith(change.only as string),
    );
  }
  return {
    sample: true,
    ...publishCatalog(offering, file, change?.verified),
    reviews,
  };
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
    expect(screen.queryByText(/conferid[ao]s? no/i)).toBeNull();
    expect(screen.queryByText(/ainda não foram carregadas/)).toBeNull();
  });
  it("shows the SIGAA verification date and link in the footer when verified metadata is present", async () => {
    const url =
      "https://sigaa.unb.br/sigaa/public/componentes/busca_componentes.jsf";
    serve(
      term({
        verified: {
          schemaVersion: 1,
          university: "unb",
          source: {
            title: "Consulta pública de componentes curriculares (SIGAA)",
            publisher: "Universidade de Brasília",
            url,
          },
          components: [
            {
              code: "FGA0073",
              name: "ELETRÔNICA DIGITAL 1",
              unit: "FACULDADE DO GAMA",
              hours: 60,
              equivalents: [["CIC0094"]],
              expression: "( CIC0094 )",
              checkedAt: "2026-12-21",
              degree: "6360/2",
            },
            {
              code: "FGA0071",
              name: "PRÁTICA DE ELETRÔNICA DIGITAL 1",
              unit: "FACULDADE DO GAMA",
              hours: 30,
              equivalents: [["CIC0094"]],
              expression: "( CIC0094 )",
              checkedAt: "2026-12-21",
              degree: "6360/2",
            },
          ],
        },
      }),
    );
    await open(`#${both}&s=equivalentes`);
    const footer = screen.getByRole("contentinfo");
    expect(footer.textContent).toContain(
      "2 disciplinas conferidas no SIGAA até 21/12/2026",
    );
    const link = within(footer).getByRole("link", { name: "SIGAA" });
    expect(link.getAttribute("href")).toBe(url);
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });
  /** A verified file with each course given, counting CIC0094, checked on its day. */
  const checkedOn = (days: Record<string, string>) => ({
    schemaVersion: 1,
    university: "unb",
    source: {
      title: "SIGAA",
      publisher: "Universidade de Brasília",
      url: "https://sigaa.unb.br/",
    },
    components: Object.entries(days).map(([code, checkedAt]) => ({
      code,
      name: code,
      unit: "FACULDADE DO GAMA",
      equivalents: [["CIC0094"]],
      checkedAt,
    })),
  });
  const warning = () =>
    screen.queryByText(/confira no SIGAA antes de se matricular/i);
  it("says when the equivalence was checked, and then does not ask to check it", async () => {
    serve(
      term({
        verified: checkedOn({ FGA0073: "2026-12-22", FGA0071: "2026-12-21" }),
      }),
    );
    await open(`#${both}&s=equivalentes`);
    // The older of the two days: both were checked by then.
    expect(screen.getByText("Conferida no SIGAA em 21/12/2026.")).toBeTruthy();
    expect(warning()).toBeNull();
  });
  it("keeps asking when only one of the courses it counts for was checked", async () => {
    serve(term({ verified: checkedOn({ FGA0073: "2026-12-21" }) }));
    await open(`#${both}&s=equivalentes`);
    expect(
      screen.getByText(
        "Conferida no SIGAA em 21/12/2026 só para Eletrônica Digital 1.",
      ),
    ).toBeTruthy();
    expect(warning()).toBeTruthy();
  });
  it("does not take the check of the equivalent course for the other direction", async () => {
    serve(term({ verified: checkedOn({ CIC0094: "2026-12-21" }) }));
    await open(`#${both}&s=equivalentes`);
    expect(screen.queryByText(/Conferida no SIGAA/)).toBeNull();
    expect(warning()).toBeTruthy();
  });
  it("keeps asking while any item of the list was not checked", async () => {
    serve(
      term({
        verified: checkedOn({ FGA0073: "2026-12-21", FGA0071: "2026-12-21" }),
      }),
    );
    await open("#d=FGA0073,FGA0071,FGA0157&s=equivalentes");
    expect(screen.getByText("Conferida no SIGAA em 21/12/2026.")).toBeTruthy();
    expect(warning()).toBeTruthy();
  });
  it.each([
    ["CIC0094", "darcy-ribeiro"],
    ["FGA0146", "gama.darcy-ribeiro"],
  ])(
    "waits for the degree with %s before adding an alternative campus",
    async (code, expected) => {
      const pending = Promise.withResolvers<Response>();
      const body = term();
      vi.stubGlobal("fetch", async (url: string) =>
        url.includes("curricula")
          ? pending.promise
          : { ok: true, json: async () => body },
      );
      await open(`#${both}&s=equivalentes&m=4120-1`);
      fireEvent.click(
        screen.getByRole("button", { name: /^Aceitar Circuitos/ }),
      );
      expect(location.hash).toContain("q=CIC0094");
      expect(location.hash).not.toContain("c=");
      await act(async () => {
        pending.resolve(
          Response.json({
            curricula: [
              {
                degree: "EXEMPLO",
                code: "4120/1",
                confidence: "official",
                courses: [
                  {
                    code,
                    name: "EXEMPLO",
                    hours: 60,
                    suggestedTerm: 1,
                    mandatory: true,
                    unit: "CIC",
                    prerequisites: [],
                    equivalents: [],
                  },
                ],
              },
            ],
          }),
        );
      });
      expect(new URLSearchParams(location.hash.slice(1)).get("c")).toBe(
        expected,
      );
    },
  );
  it("warns about the travel time, then accepts, adds the campus and can take it back", async () => {
    await open(`#${both}&s=equivalentes`);
    expect(screen.getByText(/90 minutos por deslocamento/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Aceitar Circuitos/ }));
    expect(window.location.hash).toContain("q=CIC0094");
    expect(window.location.hash).toContain("c=gama.darcy-ribeiro");
    fireEvent.click(screen.getByRole("button", { name: /^Tirar Circuitos/ }));
    expect(window.location.hash).not.toContain("q=");
  });
  const keep = (passed: string[], direct: string[]) =>
    localStorage.setItem(
      "gradear.transcript",
      JSON.stringify({ passed, direct, pending: ["FGA0073"], names: {} }),
    );
  it("does not let a course counted as fulfilled, but not taken, count again", async () => {
    keep(["CIC0094"], []);
    await open("#d=FGA0313&s=equivalentes");
    expect(
      screen.getByText(/aparece como cumprida, mas não como cursada/),
    ).toBeTruthy();
    expect(screen.queryByText(/Você já cursou/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Aceitar/ })).toBeNull();
  });
  it("ignores a course taken off the passed ones but left among the direct ones", async () => {
    keep(["MAT0025"], ["CIC0094"]);
    await open("#d=FGA0313&s=equivalentes");
    expect(
      screen.getByRole("button", { name: /^Aceitar Circuitos/ }),
    ).toBeTruthy();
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
  it("puts only the touched course on the list when two pending ones share the alternative", async () => {
    localStorage.setItem(
      "gradear.transcript",
      JSON.stringify({
        passed: [],
        pending: ["FGA0073", "FGA0071"],
        direct: [],
        names: {},
      }),
    );
    await open("#d=FGA0313&s=equivalentes");
    fireEvent.click(screen.getByRole("button", { name: /^Aceitar Circuitos/ }));
    expect(window.location.hash).toContain("FGA0073~");
    expect(window.location.hash).not.toContain("FGA0071");
    expect(
      screen.getByText(/Também vale por Prática de Eletrônica Digital 1/),
    ).toBeTruthy();
  });
  it("titles each one right under the title of the screen", async () => {
    await open("#d=FGA0073&s=equivalentes");
    expect(
      screen.getByRole("heading", { level: 3, name: /CIC0094/ }),
    ).toBeTruthy();
  });
  it("lets go of an accepted alternative that counts for nothing wanted any more", async () => {
    await open("#d=FGA0071&q=CIC0094&c=gama.darcy-ribeiro&s=disciplinas");
    fireEvent.click(screen.getByRole("button", { name: /^Tirar Prática/ }));
    expect(window.location.hash).not.toContain("q=");
  });
  it("keeps it while another wanted course still counts for it", async () => {
    await open(`#${both}&q=CIC0094&c=gama.darcy-ribeiro&s=disciplinas`);
    fireEvent.click(screen.getByRole("button", { name: /^Tirar Prática/ }));
    expect(window.location.hash).toContain("q=CIC0094");
  });
  it("says it does not know, not that there is none, when the catalogue is missing", async () => {
    const old = term();
    serve({
      ...old,
      catalog: undefined,
      offering: {
        ...old.offering,
        courses: old.offering.courses.map((c: object) => ({
          ...c,
          equivalents: undefined,
          prerequisites: undefined,
        })),
      },
    });
    await open("#d=FGA0073&s=equivalentes");
    expect(
      screen.getByText(/Ainda não sabemos se há equivalente para/),
    ).toBeTruthy();
    expect(screen.queryByText(/não tem equivalente/)).toBeNull();
  });
  it("says the UnB list has none only when the catalogue says an empty list", async () => {
    await open("#d=CIC0094&s=equivalentes");
    expect(
      screen.getByText(
        /Na lista da UnB, Circuitos Digitais não tem equivalente/,
      ),
    ).toBeTruthy();
  });
  it("does not warn about travel on an alternative that cannot be accepted", async () => {
    await open("#d=FGA0108&s=equivalentes");
    expect(screen.queryByText(/90 minutos/)).toBeNull();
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
    serve(term({ only: "FGA" }));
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
    serve(term({ only: "CIC" }));
    await open(`#${both}&s=caminho`);
    expect(await screen.findByText(/Sem turma em 2027.1/)).toBeTruthy();
    cleanup();
    await open(`${accepted}&s=caminho`);
    await act(async () => undefined);
    expect(screen.queryByText(/Sem turma em 2027.1/)).toBeNull();
  });
});
