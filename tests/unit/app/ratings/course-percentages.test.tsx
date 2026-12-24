// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { readPassRates } from "../../../../src/adapters/unb/pass-rates";
import { CoursePercentages } from "../../../../src/app/ratings/course-percentages";

afterEach(cleanup);

const row = {
  course: "CCA0015",
  measure: "failed",
  source: "pedido 23546.103234/2025-11 pela Lei de Acesso à Informação",
  terms: [
    { term: "2024.0", percent: 21 },
    { term: "2024.1", percent: 18.24 },
    { term: "2025.1", percent: 49.77 },
  ],
};
const show = (changes: object = {}, course = row.course) =>
  render(
    <CoursePercentages
      course={course}
      passRates={readPassRates({
        schemaVersion: 1,
        collectedAt: "2026-12-24",
        rates: [],
        percentages: [{ ...row, ...changes }],
      })}
    />,
  );
const closed = () => screen.getByRole("group") as HTMLDetailsElement;
const terms = () =>
  [...closed().querySelectorAll("li")].map((item) => item.textContent);
const warning = /pode incluir quem trancou/;

describe("CoursePercentages", () => {
  it("keeps only the newest term in sight, and the others closed", () => {
    show();
    const newest = screen.getByText(
      "Reprovação na disciplina em 2025.1: 50% · a UnB não informou quantos estudantes · oficial · UnB",
    );
    expect(closed().contains(newest)).toBe(false);
    expect(closed().open).toBe(false);
    expect(screen.getByText("Outros semestres e a fonte")).toBeTruthy();
    expect(terms()).toEqual(["2024.1: 18%", "Verão de 2024 (2024.0): 21%"]);
  });

  it("credits the request and never lets a failure read as the rest approved", () => {
    show();
    expect(closed().textContent).toContain(`Fonte: UnB, ${row.source}.`);
    expect(screen.getByText(warning)).toBeTruthy();
  });

  it("warns of nothing about an approval, and tells what the document leaves unsaid", () => {
    show({ measure: "passed", note: "Sem campus." });
    expect(screen.queryByText(warning)).toBeNull();
    expect(screen.getByText("Sem campus.")).toBeTruthy();
  });

  it("with a single term offers only the source", () => {
    show({ terms: [{ term: "2025.1", percent: 49.77 }] });
    expect(screen.getByText("Fonte")).toBeTruthy();
    expect(closed().querySelector("ul")).toBeNull();
  });

  it("shows nothing for a course without them", () => {
    expect(show({}, "MAT0025").container.innerHTML).toBe("");
  });
});
