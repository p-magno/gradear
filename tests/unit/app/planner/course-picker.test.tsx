// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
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

  it("offers the campuses of the data, with Gama ticked", () => {
    show(several);
    const group = within(screen.getByRole("group", { name: "Campus" }));
    expect(
      group
        .getAllByRole("checkbox")
        .map((box) => [
          box.parentElement?.textContent,
          (box as HTMLInputElement).checked,
        ]),
    ).toEqual([
      ["Gama", true],
      ["Darcy Ribeiro", false],
    ]);
  });

  it("accepts another campus, and lets go of it", () => {
    const { onCampuses } = show(several);
    fireEvent.click(screen.getByLabelText("Darcy Ribeiro"));
    expect(onCampuses).toHaveBeenLastCalledWith(["gama", "darcy-ribeiro"]);
    cleanup();
    const again = show(several, { accepted: ["gama", "darcy-ribeiro"] });
    fireEvent.click(screen.getByLabelText("Gama"));
    expect(again.onCampuses).toHaveBeenLastCalledWith(["darcy-ribeiro"]);
  });

  it("never lets the last campus go", () => {
    show(several);
    expect((screen.getByLabelText("Gama") as HTMLInputElement).disabled).toBe(
      true,
    );
  });

  it("says where the sections of each result are", () => {
    show(several);
    search("calculo");
    const row = screen.getByRole("button", { name: /^MAT0025/ });
    expect(row.textContent).toContain("Gama: 1 turma");
    expect(row.textContent).toContain("Darcy Ribeiro: 2 turmas");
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
    show(several, { wanted: [{ code: "FIS0001", required: true }] });
    const button = screen.getByRole("button", {
      name: "Aceitar Darcy Ribeiro",
    });
    button.focus();
    fireEvent.click(button);
    expect(document.activeElement).toBe(
      screen.getByRole("group", { name: "Campus" }),
    );
  });
});
