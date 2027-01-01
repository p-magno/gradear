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
import { publishCatalog } from "../../../../scripts/publish-catalog.mts";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { Planner } from "../../../../src/app/planner/planner";
import { type PlanRequest, plan } from "../../../../src/planner/plan";

const sampleOf = (name: string) =>
  JSON.parse(readFileSync(`data/sample/${name}.json`, "utf8"));

const component = (code: string, equivalents: string[][]) => ({
  code,
  name: `NOME ${code}`,
  unit: "UNIDADE",
  hours: 60,
  equivalents,
  prerequisites: [],
  corequisites: [],
});
const course = (code: string, meetingTimes: string, campus: string) => ({
  code,
  name: `NOME ${code}`,
  hours: 60,
  sections: [
    { id: "01", professors: [], meetingTimes, campus, room: null, seats: null },
  ],
});

const ALL_THREE = ["FAR0004", "FAR0172", "FAR0177"];

/** What was read on SIGAA, over the list of 2022 that still takes one course alone. */
const checked = (code: string, own: string) => ({
  code,
  name: `NOME ${code}`,
  unit: "UNIDADE",
  hours: 60,
  equivalents: [ALL_THREE, [own]],
  expression: "",
  checkedAt: "2026-12-29",
});

/** The public file as the build writes it, with both layers of the catalogue. */
function published() {
  const offering = sampleOf("offering");
  offering.courses = [
    course("FAR0004", "2T23", "darcy-ribeiro"),
    course("FAR0172", "3T23", "darcy-ribeiro"),
    course("FAR0177", "4T23", "darcy-ribeiro"),
    course("FCE0932", "5T23", "ceilandia"),
    course("FCE0936", "6T23", "ceilandia"),
    course("FCE0001", "2M12", "ceilandia"),
  ];
  const file = sampleOf("catalog");
  file.components = [
    component("FCE0256", [["FAR0177"]]),
    component("FCE0370", [["FAR0004"]]),
    component("FAR0004", [["FCE0370"]]),
    component("FAR0172", []),
    component("FAR0177", [["FCE0256"]]),
    component("FCE0001", []),
  ];
  const verified = {
    schemaVersion: 1,
    university: "unb",
    source: {
      title: "Consulta pública de componentes curriculares (SIGAA)",
      publisher: "Universidade de Brasília",
      url: "https://sigaa.unb.br/sigaa/public/componentes/busca_componentes.jsf",
    },
    components: [checked("FCE0256", "FCE0932"), checked("FCE0370", "FCE0936")],
  };
  return {
    sample: true,
    ...publishCatalog(offering, file, verified),
    reviews: [],
  };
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
/** As the screen writes the name of the course: "Nome Fce0932". */
const named = (code: string) => `Nome ${code[0]}${code.slice(1).toLowerCase()}`;
async function open(hash: string) {
  window.history.replaceState(null, "", `/${hash}`);
  render(<Planner spawn={spawn} />);
  await screen.findByRole("navigation", { name: "Principal" });
  await act(async () => undefined);
}

beforeEach(() => {
  const body = published();
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue({ ok: true, status: 200, json: async () => body }),
  );
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe.each([
  ["FCE0256", "FAR0177", "FCE0932"],
  ["FCE0370", "FAR0004", "FCE0936"],
])("%s, which %s alone no longer fulfils", (code, old, own) => {
  // What the address and the browser hold for who accepted it before.
  const accepted = `d=FCE0001,${code}~&c=darcy-ribeiro.ceilandia&q=${old}`;

  it("offers only what SIGAA accepts", async () => {
    await open(`#d=${code}~&s=equivalentes`);
    const items = within(
      screen.getByRole("list", { name: "Equivalências" }),
    ).getAllByRole("listitem");
    expect(items.map((item) => item.querySelector("h3")?.textContent)).toEqual([
      expect.stringContaining(`· ${own} · Ceilândia · 1 turma`),
      expect.stringContaining("· FAR0004 + FAR0172 + FAR0177 ·"),
    ]);
    expect(
      screen
        .getAllByRole("button", { name: /^Aceitar / })
        .map((button) => button.getAttribute("aria-label")),
    ).toEqual([`Aceitar ${named(own)}`]);
  });

  it("takes the one accepted before out of the schedules, and says that the course has no section", async () => {
    await open(`#${accepted}&s=grades`);
    const list = screen.getByRole("list", { name: "Melhores grades" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(1);
    expect(document.body.textContent).not.toContain("no lugar de");
    expect(document.body.textContent).not.toContain(old);
    expect(
      screen.getByText(
        `Sem turma em 2027.1: ${code}. Essas disciplinas ficam fora de todas as grades.`,
      ),
    ).toBeTruthy();
  });

  it("opens another week in place of the chosen one saved in the browser, and keeps the kept one for later", async () => {
    const week = `FCE0001-01+${old}-01`;
    const choices = `#${accepted}&s=pronta&a=${week.replace("+", ".")}`;
    const kept = JSON.stringify({ term: "2027.1", weeks: [week] });
    localStorage.setItem("gradear.choices", choices);
    localStorage.setItem("gradear.kept", kept);
    await open("");
    expect(
      screen.getByRole("heading", { name: "Grade escolhida" }),
    ).toBeTruthy();
    expect(screen.getAllByText(/FCE0001/).length).toBeGreaterThan(0);
    expect(document.body.textContent).not.toContain(old);
    fireEvent.click(screen.getByRole("button", { name: "0 guardadas" }));
    expect(
      screen.getByText(/^1 guardada não cabe nas escolhas de agora/),
    ).toBeTruthy();
    // Nothing saved is erased.
    expect(localStorage.getItem("gradear.choices")).toBe(choices);
    expect(localStorage.getItem("gradear.kept")).toBe(kept);
  });

  it("does not leave the one accepted before as a chosen course, and offers the right one", async () => {
    await open(`#${accepted}&s=equivalentes`);
    expect(window.location.hash).toContain(`d=FCE0001,${code}~&`);
    expect(screen.queryByRole("button", { name: /^Tirar / })).toBeNull();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(
      screen.getByRole("button", { name: `Aceitar ${named(own)}` }),
    );
    fireEvent.click(screen.getAllByRole("button", { name: "Grades" })[0]);
    await act(async () => undefined);
    expect(
      screen.getAllByText(new RegExp(`${named(own)} no lugar de`)).length,
    ).toBeGreaterThan(0);
  });
});
