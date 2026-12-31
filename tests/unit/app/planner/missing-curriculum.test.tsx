// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Planner } from "../../../../src/app/planner/planner";
import { renderPlanner } from "../../../fixtures/render-planner";
import { sampleOf, spawn, withDegree, withUnits } from "../entry/world";

// A choice saved in the browser waits for its curriculum: one without a number may come back
// with the number of SIGAA, and whoever opened the site in between must not lose it (ADR 0066).
const SAVED = "gradear.choices";
const saved = () => localStorage.getItem(SAVED);
const degree = () => screen.getByLabelText<HTMLSelectElement>("Curso").value;

/** Opens the whole site as a returning student: nothing in the address, the choice in the browser. */
async function comeBack(curricula: object) {
  window.history.replaceState(null, "", "/");
  const asked: string[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      asked.push(url);
      return {
        ok: true,
        status: 200,
        json: async () =>
          url.includes("curricula")
            ? curricula
            : {
                sample: true,
                offering: withUnits,
                reviews: [sampleOf("reviews-undb")],
              },
      };
    }),
  );
  renderPlanner(<Planner spawn={spawn} />);
  await screen.findByRole("navigation", { name: "Principal" });
  await act(async () => undefined);
  // The file was read, so the site already knows that the curriculum is not there.
  expect(asked).toContain("/data/curricula.json");
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe.each([
  [
    "without a number",
    "curso-inventado-bacharelado-2019.2",
    "nf-curso-inventado-bacharelado-2019.2",
  ],
  ["with a number", "7777-1", "7777/1"],
])("a saved curriculum %s that is not in the data", (_, value, code) => {
  const absent = withDegree("OUTRO CURSO", [["8888/1", "2020.1"]]);
  const present = withDegree("CURSO INVENTADO", [[code, "2019.2"]]);

  it.each([
    ["the first screen", ""],
    ["Meu curso", "&s=curso"],
    ["the courses", "&s=disciplinas"],
    ["the schedules", "&s=grades"],
  ])("is still saved, just as it was, after opening %s", async (_, panel) => {
    const choice = `#d=FGA0146&c=gama&m=${value}${panel}`;
    localStorage.setItem(SAVED, choice);
    await comeBack(absent);
    expect(saved()).toBe(choice);
  });

  it("is kept when the site writes the campus, or the student changes something else", async () => {
    localStorage.setItem(SAVED, `#d=FGA0146&m=${value}&s=curso`);
    await comeBack(absent);
    expect(degree()).toBe("");
    expect(saved()).toBe(`#d=FGA0146&c=gama&m=${value}&s=curso`);
    fireEvent.click(screen.getByRole("button", { name: "Disciplinas" }));
    expect(saved()).toBe(`#d=FGA0146&c=gama&m=${value}&s=disciplinas`);
  });

  it("opens again when the data brings it back", async () => {
    localStorage.setItem(SAVED, `#d=FGA0146&c=gama&m=${value}&s=curso`);
    await comeBack(absent);
    cleanup();
    await comeBack(present);
    expect(degree()).toBe("Curso Inventado");
  });
});
