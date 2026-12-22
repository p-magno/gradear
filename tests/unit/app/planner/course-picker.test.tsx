// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Catalog } from "../../../../src/adapters/unb/catalog";
import type { OfferedCourse } from "../../../../src/adapters/unb/offering";
import { CoursePicker } from "../../../../src/app/planner/course-picker";
import type { Section } from "../../../../src/engine/section";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";

afterEach(cleanup);

const section = (course: string, id: string, campus: string): Section => ({
  course,
  id,
  campus,
  room: null,
  seats: null,
  professors: [],
  ...parseMeetingTimes("35M12"),
});
const course = (
  code: string,
  name: string,
  ...campuses: string[]
): OfferedCourse => ({
  code,
  name,
  credits: 4,
  sections: campuses.map((campus, i) => section(code, `0${i + 1}`, campus)),
});

const onlyGama = [course("FGA0146", "Estruturas de Dados", "gama", "gama")];
const several = [
  course("MAT0025", "Cálculo 1", "gama", "darcy-ribeiro", "darcy-ribeiro"),
  course("FIS0001", "Física 1", "darcy-ribeiro"),
  course("FGA0146", "Estruturas de Dados", "gama"),
  course("CIC0001", "Lógica", "gama", "unknown"),
];

function show(
  courses: readonly OfferedCourse[],
  more: Partial<Parameters<typeof CoursePicker>[0]> = {},
) {
  const onCampuses = vi.fn();
  const onChange = vi.fn();
  render(
    <CoursePicker
      courses={courses}
      wanted={[]}
      accepted={["gama"]}
      onChange={onChange}
      onCampuses={onCampuses}
      {...more}
    />,
  );
  return { onCampuses, onChange };
}
const search = (query: string) =>
  fireEvent.change(screen.getByRole("searchbox"), { target: { value: query } });

describe("CoursePicker campus", () => {
  it("looks as it always did when the data have only Gama", () => {
    show(onlyGama);
    expect(screen.queryByRole("group", { name: "Campus" })).toBeNull();
    search("estruturas");
    expect(screen.queryByText(/Gama/)).toBeNull();
    expect(screen.queryByText(/campus/)).toBeNull();
  });

  it("shows the campus shortcut only when the data have another campus", () => {
    const onCampus = vi.fn();
    show(several, { onCampus });
    fireEvent.click(screen.getByRole("button", { name: "Campus" }));
    expect(onCampus).toHaveBeenCalledTimes(1);
    cleanup();
    show(onlyGama, { onCampus });
    expect(screen.queryByRole("button", { name: "Campus" })).toBeNull();
  });

  it("builds the grade from the courses chosen", () => {
    const onBuild = vi.fn();
    show(several, { onBuild });
    expect(screen.queryByRole("button", { name: /Montar grade/ })).toBeNull();
    cleanup();
    show(several, { onBuild, wanted: [{ code: "MAT0025", required: true }] });
    fireEvent.click(screen.getByRole("button", { name: /Montar grade/ }));
    expect(onBuild).toHaveBeenCalledTimes(1);
  });

  it("says where the sections of each result are", () => {
    show(several);
    search("calculo");
    const row = screen.getByRole("button", { name: /^MAT0025/ });
    expect(row.textContent).toContain("Gama: 1 turma");
    expect(row.textContent).toContain("Darcy Ribeiro: 2 turmas");
  });

  it("says the number of sections once when a course is at one campus only", () => {
    show(several);
    search("estruturas");
    const row = screen.getByRole("button", { name: /^FGA0146/ });
    expect(row.textContent).toContain("Gama: 1 turma");
    expect(row.textContent?.match(/turma/g)).toHaveLength(1);
    expect(row.textContent).toContain("4 créditos");
  });

  it("keeps the total beside the credits when the sections are at several campuses", () => {
    show(several);
    search("calculo");
    const row = screen.getByRole("button", { name: /^MAT0025/ });
    expect(row.textContent).toContain("4 créditos · 3 turmas");
  });

  it("warns about a section whose campus nobody informed", () => {
    show(several);
    search("logica");
    expect(
      screen.getByRole("button", { name: /^CIC0001/ }).textContent,
    ).toContain("campus não informado: 1 turma");
  });

  it("warns about unknown campus even when the data have only Gama", () => {
    show([course("CIC0001", "Lógica", "gama", "unknown")]);
    search("logica");
    expect(screen.getByRole("button").textContent).toContain(
      "campus não informado",
    );
    expect(screen.queryByRole("group", { name: "Campus" })).toBeNull();
  });

  it("tells a chosen course has no section at the accepted campus, and offers the other", () => {
    const { onCampuses } = show(several, {
      wanted: [{ code: "FIS0001", required: true }],
    });
    const chosen = screen.getByRole("list", { name: "Disciplinas escolhidas" });
    expect(chosen.textContent).toContain("Sem turma em Gama");
    fireEvent.click(
      within(chosen).getByRole("button", { name: "Aceitar Darcy Ribeiro" }),
    );
    expect(onCampuses).toHaveBeenCalledWith(["gama", "darcy-ribeiro"]);
  });

  it("stays quiet about a chosen course that has a section at the accepted campus", () => {
    show(several, { wanted: [{ code: "MAT0025", required: true }] });
    expect(screen.queryByText(/Sem turma em/)).toBeNull();
  });

  it("takes the focus to the campus control when the button that had it goes away", () => {
    show(several, {
      wanted: [{ code: "FIS0001", required: true }],
      onCampus: vi.fn(),
    });
    const button = screen.getByRole("button", {
      name: "Aceitar Darcy Ribeiro",
    });
    button.focus();
    fireEvent.click(button);
    expect(document.activeElement).toBe(
      screen.getByRole("button", { name: "Campus" }),
    );
  });
});

describe("the notice of prerequisites", () => {
  const known = (
    code: string,
    prerequisites: readonly (readonly string[])[] | null,
  ) => ({
    code,
    name: `Nome ${code}`,
    unit: null,
    equivalents: [],
    prerequisites,
  });
  const catalog = {
    source: null,
    courses: new Map(
      [
        known("FGA0146", [["CIC0004", "MAT0025"], ["CIC0007"]]),
        known("MAT0025", []),
        known("CIC0001", null),
        known("CIC0004", []),
        known("CIC0007", []),
      ].map((c) => [c.code, c]),
    ),
  } as unknown as Catalog;
  const wanted = (code: string) => [{ code, required: true }];

  it("names what is missing, by the alternative closest to being met", () => {
    show(several, {
      catalog,
      wanted: wanted("FGA0146"),
      completed: new Set(["MAT0025"]),
    });
    expect(
      screen.getByText("Falta pré-requisito:").parentElement?.textContent,
    ).toContain("Nome CIC0004 (CIC0004)");
  });

  it("says nothing when one alternative is met or the course asks for none", () => {
    show(several, {
      catalog,
      wanted: [...wanted("FGA0146"), ...wanted("MAT0025")],
      completed: new Set(["CIC0007"]),
    });
    expect(screen.queryByText(/pré-requisito/i)).toBeNull();
    expect(screen.queryByText(/Pede antes/)).toBeNull();
  });

  it("shows every alternative before the student tells what was passed", () => {
    const onHistory = vi.fn();
    show(several, { catalog, wanted: wanted("FGA0146"), onHistory });
    expect(screen.getByText(/Pede antes/).textContent).toContain(
      ", ou Nome CIC0007",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Marcar o que já cursei" }),
    );
    expect(onHistory).toHaveBeenCalled();
  });

  it("accepts a prerequisite passed under its new code or an equivalent", () => {
    const old = known("FGA0172", null);
    const catalog = {
      source: null,
      courses: new Map([
        ["FGA0146", known("FGA0146", [["FGA0172"]])],
        ["FGA0172", old],
        ["FGA0313", { ...known("FGA0313", []), name: old.name }],
        ["FGA0400", { ...known("FGA0400", []), equivalents: [["FGA0172"]] }],
        ["FGA0500", known("FGA0500", [])],
      ]),
    } as unknown as Catalog;
    const warned = (passed: string) => {
      show(several, {
        catalog,
        wanted: wanted("FGA0146"),
        completed: new Set([passed]),
      });
      const found = screen.queryByText("Falta pré-requisito:") !== null;
      cleanup();
      return found;
    };
    expect(["FGA0313", "FGA0400", "FGA0500"].map(warned)).toEqual([
      false,
      false,
      true,
    ]);
  });

  it("keeps a long list of alternatives short", () => {
    const long = {
      source: null,
      courses: new Map([
        ["FGA0146", known("FGA0146", [["A"], ["B"], ["C"], ["D"], ["E"]])],
      ]),
    } as unknown as Catalog;
    show(several, { catalog: long, wanted: wanted("FGA0146") });
    expect(screen.getByText(/Pede antes/).textContent).toContain(
      "A, ou B, ou C, ou 2 outras opções.",
    );
  });

  it("does not take an unknown list for an empty one", () => {
    show(several, { catalog, wanted: wanted("CIC0001"), completed: new Set() });
    expect(screen.getByText(/Pré-requisitos não publicados/)).toBeTruthy();
  });
});
