// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { Planner } from "../../../../src/app/planner/planner";
import { PublishedCredits } from "../../../../src/app/planner/published-credits";
import { spawn } from "../entry/world";

const courses = ["ABC0001", "ABC0002"].map((code, i) => ({
  code,
  name: i ? "BETA" : "ALFA",
  hours: 240,
  sections: (i ? ["3M12"] : ["2M12", "2M12"]).map((meetingTimes, j) => ({
    id: "0" + (j + 1),
    professors: [],
    meetingTimes,
    campus: "gama",
    room: null,
    seats: null,
  })),
}));
const offering = {
  schemaVersion: 1,
  university: "unb",
  term: "2027.1",
  collectedAt: "2026-12-21",
  courses,
};
const curricula = [
  ["1111/1", 450],
  ["1111/2", 480],
  ["2222/1", null],
  ["3333/1", 420],
  ["4444/1", 14],
].map(([code, maxHoursPerTerm]) => ({
  degree: String(code).split("/")[0],
  code,
  maxHoursPerTerm,
  courses,
}));
const base = "d=ABC0001,ABC0002&c=gama";
const named = base + "&m=1111-1&a=ABC0001-01.ABC0002-01";
function address(hash: string) {
  window.history.replaceState(null, "", "/#" + hash);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}
async function open(
  hash: string,
  file = Promise.resolve({ curricula }),
  offered = offering,
) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => ({
      ok: true,
      json: async () =>
        url.includes("curricula") ? file : { offering: offered, reviews: [] },
    })),
  );
  const limits: number[] = [];
  function start() {
    const worker = spawn();
    const post = worker.postMessage.bind(worker);
    worker.postMessage = (request) => {
      limits.push(request.credits.max);
      post(request);
    };
    return worker;
  }
  address(hash);
  render(
    <PublishedCredits value={40}>
      <Planner spawn={start} />
    </PublishedCredits>,
  );
  await screen.findByRole("navigation", { name: "Principal" });
  await act(async () => undefined);
  return () => limits.at(-1);
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

it("replans on the same page across versions, degrees, missing hours and no degree", async () => {
  const maxNow = await open(base + "&s=grades");
  expect(maxNow()).toBe(40);
  for (const [code, max] of [
    ["1111-1", 30],
    ["1111-2", 32],
    ["3333-1", 28],
    ["2222-1", 40],
    ["4444-1", 40],
    ["", 40],
  ] as const) {
    await act(async () => address(base + "&s=grades&m=" + code));
    if (max < 32)
      expect(
        await screen.findByText(
          `Juntas, as obrigatórias passam de ${max} créditos, o máximo da sua matriz por semestre.`,
        ),
      ).toBeTruthy();
    else expect(await screen.findByText(/^2 grades possíveis/)).toBeTruthy();
    expect(maxNow()).toBe(max);
    expect(location.hash).toContain(base);
  }
});
it.each(["loaded", "offline"])(
  "keeps the linked week and saved week while loading and after %s",
  async (status) => {
    const pending = Promise.withResolvers<{ curricula: typeof curricula }>();
    localStorage.setItem(
      "gradear.kept",
      JSON.stringify({ term: "2027.1", weeks: ["ABC0001-02+ABC0002-01"] }),
    );
    const maxNow = await open(named + "&s=pronta", pending.promise);
    expect(maxNow()).toBe(40);
    function check() {
      expect(button("1 guardada")).toBeTruthy();
      expect(
        screen.getByRole("checkbox", { name: /Alfa Turma 01 deferida/ }),
      ).toBeTruthy();
      expect(location.hash).toContain(named);
    }
    check();
    await act(async () => {
      if (status === "loaded") pending.resolve({ curricula });
      else pending.reject(new Error("offline"));
    });
    check();
    expect(maxNow()).toBe(status === "loaded" ? 30 : 40);
    fireEvent.click(button("1 guardada"));
    fireEvent.click(button("Ficar com a guardada 1"));
    expect(location.hash).toContain("a=ABC0001-02.ABC0002-01");
    expect(
      screen.getByRole("checkbox", { name: /Alfa Turma 02 deferida/ }),
    ).toBeTruthy();
  },
);
it("keeps the same-time replacement above the new cap", async () => {
  await open(named + "&s=semana");
  fireEvent.click(button(/Trocar pela turma 02/));
  expect(location.hash).toContain("a=ABC0001-02.ABC0002-01");
  expect(button(/Trocar pela turma 01/)).toBeTruthy();
});
it("keeps the backup until the student explicitly replans around a granted section", async () => {
  await open(named + "&s=pronta");
  fireEvent.click(button("Plano B para Alfa"));
  fireEvent.click(button("Trocar para a turma 02"));
  fireEvent.click(
    screen.getByRole("checkbox", { name: /Alfa Turma 02 deferida/ }),
  );
  fireEvent.click(button("Montar o resto da grade"));
  expect(location.hash).toContain("f=ABC0001-02");
  expect(location.hash).toContain("d=ABC0001,ABC0002");
  expect(
    await screen.findByText(/o máximo da sua matriz por semestre/),
  ).toBeTruthy();
});

it.each([base, base.replace("&c=gama", "")])(
  "keeps a visible week without a key as the curriculum arrives for %s",
  async (address) => {
    const pending = Promise.withResolvers<{ curricula: typeof curricula }>();
    const hash = address + "&m=1111-1&s=semana";
    const maxNow = await open(hash, pending.promise);
    const week = () => screen.queryByRole("region", { name: "Grade aberta" });
    expect(week()).toBeTruthy();
    await act(async () => pending.resolve({ curricula }));
    expect(maxNow()).toBe(30);
    expect(week()).toBeTruthy();
    expect(location.hash).toBe("#" + base + "&m=1111-1&s=semana");
  },
);

it("reopens a saved week without celebrating and keeps it across degree and version changes", async () => {
  const hash = named + "&s=pronta";
  localStorage.setItem(
    "gradear.kept",
    JSON.stringify({ term: "2027.1", weeks: ["ABC0001-01+ABC0002-01"] }),
  );
  const maxNow = await open(hash);
  for (const [code, max] of [
    ["1111-1", 30],
    ["1111-2", 32],
    ["3333-1", 28],
  ] as const) {
    if (code !== "1111-1")
      await act(async () => address(hash.replace("1111-1", code)));
    expect(maxNow()).toBe(max);
    expect(button("1 guardada")).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: "Grade escolhida" }),
    ).toBeTruthy();
    expect(screen.queryByText("ACHOOU!")).toBeNull();
    expect(
      screen.getByRole("checkbox", { name: /Alfa Turma 01 deferida/ }),
    ).toBeTruthy();
    expect(
      screen.getByRole("checkbox", { name: /Beta Turma 01 deferida/ }),
    ).toBeTruthy();
    expect(location.hash).toContain("a=ABC0001-01.ABC0002-01");
  }
});

it.each([
  ["1111-1", "a sua matriz permite até 30"],
  ["", "o Gradear monta até 40"],
  ["2222-1", "o Gradear monta até 40"],
  ["4444-1", "o Gradear monta até 40"],
])("names the source when no single course fits (%s)", async (code, source) => {
  const heavy = { ...offering, courses: [{ ...courses[0], hours: 690 }] };
  await open("d=ABC0001&c=gama&s=grades&m=" + code, undefined, heavy);
  expect(
    screen.getByText(
      `Nenhuma disciplina da lista cabe sozinha: ${source} créditos por semestre. Troque alguma.`,
    ),
  ).toBeTruthy();
});
