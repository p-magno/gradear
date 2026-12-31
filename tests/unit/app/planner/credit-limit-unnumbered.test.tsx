// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Planner } from "../../../../src/app/planner/planner";
import { PublishedCredits } from "../../../../src/app/planner/published-credits";
import { publishedLimit } from "../../../../src/curriculum/published-limit";
import { spawn } from "../entry/world";

// The limit of ADR 0067 in the versions without a number of ADR 0066. All of it is invented.
const courses = ["ABC0001", "ABC0002"].map((code, i) => ({
  code,
  name: i ? "BETA" : "ALFA",
  hours: 240,
  sections: [
    {
      id: "01",
      professors: [],
      meetingTimes: i ? "3M12" : "2M12",
      campus: "gama",
      room: null,
      seats: null,
    },
  ],
}));
const version = (
  degree: string,
  code: string,
  effectiveFrom: string,
  maxHoursPerTerm: number | null,
) => ({
  degree,
  code,
  effectiveFrom,
  minHoursPerTerm: null,
  maxHoursPerTerm,
  courses,
});
const curricula = [
  // A copy never brings the limit; an old version may.
  version(
    "DIREITO INVENTADO",
    "nf-direito-inventado-bacharelado-2019.2",
    "2019.2",
    null,
  ),
  version("DIREITO INVENTADO", "5555/-2", "2017.1", 420),
  version("ENGENHARIA INVENTADA", "1111/1", "2020.1", 600),
  // Replaced by the one above, so it never reaches the student.
  version("ENGENHARIA INVENTADA", "1111/-1", "2010.1", 900),
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

/** Opens the schedules with the limit this file publishes, and gives the one the search got. */
async function open(m: string, hours = 240) {
  const offering = {
    schemaVersion: 1,
    university: "unb",
    term: "2027.1",
    collectedAt: "2026-12-21",
    courses: courses.map((course) => ({ ...course, hours })),
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => ({
      ok: true,
      json: async () =>
        url.includes("curricula") ? { curricula } : { offering, reviews: [] },
    })),
  );
  const limits: number[] = [];
  window.history.replaceState(
    null,
    "",
    `/#d=ABC0001,ABC0002&c=gama&s=grades&m=${m}`,
  );
  render(
    <PublishedCredits
      value={publishedLimit(() => JSON.stringify({ curricula }))}
    >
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
      />
    </PublishedCredits>,
  );
  await screen.findByRole("navigation", { name: "Principal" });
  await act(async () => undefined);
  return limits.at(-1);
}

it("publishes no limit of an old version that a numbered one replaced", () => {
  expect(publishedLimit(() => JSON.stringify({ curricula }))).toBe(40);
});

it("searches a copy without a limit with the published one, as with no degree", async () => {
  expect(await open("direito-inventado-bacharelado-2019.2")).toBe(40);
  expect(await screen.findByText(/^1 grade possível/)).toBeTruthy();
});

it("does not say the limit is of the copy when it is not", async () => {
  await open("direito-inventado-bacharelado-2019.2", 690);
  expect(
    screen.getByText(
      "Nenhuma disciplina da lista cabe sozinha: o Gradear monta até 40 créditos por semestre. Troque alguma.",
    ),
  ).toBeTruthy();
  expect(document.body.textContent).not.toContain("a sua matriz");
});

it("uses the limit of an old version that has one", async () => {
  expect(await open("5555-antiga-2-2017.1")).toBe(28);
  expect(
    await screen.findByText(
      "Juntas, as obrigatórias passam de 28 créditos, o máximo da sua matriz por semestre.",
    ),
  ).toBeTruthy();
});
