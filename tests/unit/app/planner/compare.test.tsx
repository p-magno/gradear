// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { readReviews } from "../../../../src/adapters/unb/reviews";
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
  it("says who was avoided, in the schedule that has them", () => {
    const [first, second] = schedules;
    const taught = {
      ...first,
      picks: first.picks.map((pick) => ({ ...pick, professors: ["ANA LIMA"] })),
    };
    render(
      <Compare
        schedules={[taught, second]}
        names={names}
        professors={{ [first.picks[0].course]: { "ANA LIMA": "avoid" } }}
        onClose={() => {}}
      />,
    );
    const [one, other] = within(
      screen.getByRole("list", { name: "Semanas lado a lado" }),
    ).getAllByRole("listitem");
    expect(one.textContent).toContain("Com quem você evitou: Ana Lima");
    expect(other.textContent).not.toContain("evitou");
  });
  it("says what is told of each professor only when the ratings may be shown", () => {
    const [first, second] = schedules;
    const taught = {
      ...first,
      picks: first.picks.map((pick, i) => ({
        ...pick,
        professors: i === 0 ? ["ANA LIMA"] : [],
      })),
    };
    const { unmount } = render(
      <Compare schedules={[taught, second]} names={names} onClose={() => {}} />,
    );
    expect(screen.queryByRole("table", { name: "Docentes" })).toBeNull();
    unmount();
    render(
      <Compare
        schedules={[taught, second]}
        names={names}
        reviews={readReviews([])}
        onClose={() => {}}
      />,
    );
    const table = screen.getByRole("table", { name: "Docentes" });
    expect(table.textContent).toContain("Ana Lima: sem avaliação");
    expect(table.textContent).toContain("a definir");
  });
  it("counts the reviews of who has no rating and no sentence to read", () => {
    const [first, second] = schedules;
    const { course } = first.picks[0];
    const taught = {
      ...first,
      picks: first.picks.map((pick, i) => ({
        ...pick,
        professors: i === 0 ? ["ANA LIMA", "BIA SOUZA"] : [],
      })),
    };
    const review = (professor: string, count: number) => ({
      course,
      professor,
      count,
      teaching: null,
      recommend: null,
      difficulty: null,
    });
    const reviews = readReviews([
      {
        schemaVersion: 1,
        source: "avaliaunb",
        collectedAt: "2026-12-20",
        reviews: [review("ANA LIMA", 1), review("BIA SOUZA", 2)],
      },
    ]);
    render(
      <Compare
        schedules={[taught, second]}
        names={names}
        reviews={reviews}
        onClose={() => {}}
      />,
    );
    expect(
      screen.getByRole("table", { name: "Docentes" }).textContent,
    ).toContain(
      "Ana Lima: 1\u00a0avaliação, ainda sem nota; Bia Souza: 2\u00a0avaliações, ainda sem nota",
    );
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
