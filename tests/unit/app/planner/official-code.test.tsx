// @vitest-environment jsdom
import { act, cleanup, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Planner } from "../../../../src/app/planner/planner";
import { renderPlanner } from "../../../fixtures/render-planner";
import { spawn } from "../entry/world";

// A link or a choice saved with the provisional code opens the curriculum with the number of SIGAA
// once both the line and the data are there (ADR 0066). The list and the data are invented.
vi.mock("../../../../src/curriculum/official-codes", () => ({
  OFFICIAL_CODES: new Map([["curso-inventado-bacharelado-2019.2", "7777/1"]]),
}));

const PROVISIONAL = "curso-inventado-bacharelado-2019.2";
const SAVED = "gradear.choices";
const course = (code: string, name: string) => ({
  code,
  name,
  hours: 240,
  suggestedTerm: 1,
  mandatory: true,
});
const offering = {
  schemaVersion: 1,
  university: "unb",
  term: "2027.1",
  collectedAt: "2026-12-21",
  courses: [
    ["ABC0001", "ALFA", "2M12"],
    ["ABC0002", "BETA", "3M12"],
  ].map(([code, name, meetingTimes]) => ({
    ...course(code, name),
    sections: [
      {
        id: "01",
        professors: [],
        meetingTimes,
        campus: "gama",
        room: null,
        seats: null,
      },
    ],
  })),
};
const version = (code: string, max: number | null, last: string) => ({
  degree: "CURSO INVENTADO",
  code,
  effectiveFrom: "2019.2",
  minHoursPerTerm: null,
  maxHoursPerTerm: max,
  courses: [course("ABC0001", "ALFA"), course("ABC0009", last)],
});
// What tells them apart on the screen: a mandatory course and the limit, 28 credits.
const copy = version(`nf-${PROVISIONAL}`, null, "SÓ NA CÓPIA");
const official = version("7777/1", 420, "SÓ NA OFICIAL");
const other = { ...version("8888/1", 600, "GAMA"), degree: "OUTRO CURSO" };
// Another version of the degree, as the field "Matriz" only shows when there are two.
const older = {
  ...version("nf-curso-inventado-bacharelado-2010.1", null, "DELTA"),
  effectiveFrom: "2010.1",
};

/** Opens the whole site, by a link or with the choice in the browser, and gives the last limit. */
async function open(
  way: "a link" | "the choice saved",
  panel: string,
  curricula: object[],
) {
  const choice = `#d=ABC0001,ABC0002&c=gama&m=${PROVISIONAL}&s=${panel}`;
  if (way === "the choice saved") localStorage.setItem(SAVED, choice);
  window.history.replaceState(null, "", way === "a link" ? `/${choice}` : "/");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => ({
      ok: true,
      status: 200,
      json: async () =>
        url.includes("curricula") ? { curricula } : { offering, reviews: [] },
    })),
  );
  const limits: number[] = [];
  renderPlanner(
    <Planner
      spawn={() => {
        const worker = spawn();
        const post = worker.postMessage.bind(worker);
        worker.postMessage = (request) => {
          limits.push(request.credits.max);
          post(request);
        };
        return worker;
      }}
    />,
  );
  await screen.findByRole("navigation", { name: "Principal" });
  await act(async () => undefined);
  return limits.at(-1);
}
const picked = (label: string) =>
  screen.getByLabelText<HTMLSelectElement>(label).selectedOptions[0].text;
const versions = () =>
  [...screen.getByLabelText<HTMLSelectElement>("Matriz").options].map(
    ({ text }) => text,
  );

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe.each(["a link", "the choice saved"] as const)(
  "%s with the provisional code",
  (way) => {
    it("opens the official curriculum and what is left of it, shown once", async () => {
      await open(way, "curso", [copy, older, official, other]);
      expect(picked("Curso")).toBe("Curso Inventado");
      expect(versions()).toEqual(["7777/1 (atual)", "2010.1 bacharelado"]);
      expect(document.body.textContent).toContain("Só na Oficial");
      expect(document.body.textContent).not.toContain("Só na Cópia");
    });

    it("searches with the limit of the official curriculum", async () => {
      expect(await open(way, "grades", [copy, official, other])).toBe(28);
    });

    it("opens the provisional one while the official is not in the data", async () => {
      await open(way, "curso", [copy, older, other]);
      expect(picked("Curso")).toBe("Curso Inventado");
      expect(versions()).toEqual(["2019.2 bacharelado", "2010.1 bacharelado"]);
      expect(document.body.textContent).toContain("Só na Cópia");
      cleanup();
      expect(await open(way, "grades", [copy, other])).toBe(32);
    });
  },
);

it("keeps the choice saved when neither curriculum is in the data, and opens it later", async () => {
  await open("the choice saved", "curso", [other]);
  const choice = `#d=ABC0001,ABC0002&c=gama&m=${PROVISIONAL}&s=curso`;
  expect(screen.getByLabelText<HTMLSelectElement>("Curso").value).toBe("");
  expect(localStorage.getItem(SAVED)).toBe(choice);
  cleanup();
  await open("the choice saved", "curso", [official, other]);
  expect(picked("Curso")).toBe("Curso Inventado");
  expect(localStorage.getItem(SAVED)).toBe(choice);
});
