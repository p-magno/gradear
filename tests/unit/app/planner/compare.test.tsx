// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { Compare } from "../../../../src/app/planner/compare";
import { plan } from "../../../../src/planner/plan";
import { request } from "../../planner/plan.test";

afterEach(cleanup);

describe("Compare", () => {
  const { schedules } = plan(request, travelMinutes);
  const names = new Map([
    ["ED1", "Estruturas de Dados 1"],
    ["MD2", "Matemática Discreta 2"],
  ]);

  it("puts the criteria side by side and points out the ones that differ", () => {
    render(<Compare schedules={schedules} names={names} onClose={() => {}} />);
    const rows = within(
      screen.getByRole("table", { name: "Nota" }),
    ).getAllByRole("row");
    expect(rows.map((r) => r.textContent)).toEqual([
      "CritérioGrade 1Grade 2",
      "Nota10025 diferente",
      "Sem sábado75 pontos0 pontos diferente",
      "Almoço livre25 pontos25 pontos",
    ]);
  });
  it("shows the section of each course, and which ones change", () => {
    render(<Compare schedules={schedules} names={names} onClose={() => {}} />);
    const rows = within(
      screen.getByRole("table", { name: "Turmas" }),
    ).getAllByRole("row");
    expect(rows.map((r) => r.textContent)).toEqual([
      "DisciplinaGrade 1Grade 2",
      "Estruturas de Dados 1turma 02 · seg e qua 10:00–11:50turma 01 · sáb 08:00–11:50 diferente",
      "Matemática Discreta 2turma 01 · ter e qui 16:00–17:50turma 01 · ter e qui 16:00–17:50",
    ]);
  });
  it("says when a course is in only one of them", () => {
    const [first] = schedules;
    const shorter = { ...first, picks: first.picks.slice(0, 1) };
    render(
      <Compare schedules={[first, shorter]} names={names} onClose={() => {}} />,
    );
    expect(screen.getByText(/fora/)).toBeTruthy();
  });
});
