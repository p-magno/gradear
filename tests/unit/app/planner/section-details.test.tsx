// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { readReviews } from "../../../../src/adapters/unb/reviews";
import { SectionDetails } from "../../../../src/app/planner/section-details";
import type { Section } from "../../../../src/engine/section";

afterEach(cleanup);

const section = (campus: string): Section => ({
  course: "MAT0025",
  id: "01",
  campus,
  room: null,
  seats: { offered: 40, taken: 10 },
  professors: [],
  ...parseMeetingTimes("35M12"),
});
const show = (campus: string) =>
  render(
    <SectionDetails
      picks={[section(campus)]}
      names={new Map([["MAT0025", "Cálculo 1"]])}
      reviews={readReviews([])}
      pinned={{}}
      onPin={() => undefined}
    />,
  );

describe("SectionDetails reviews", () => {
  const review = {
    course: "MAT0025",
    professor: "ANA LIMA",
    count: 6,
    teaching: 0.9,
    recommend: 1,
    difficulty: 0.5,
  };
  const reviewed = (
    source: string,
    more: object = {},
    reviewsPublished = true,
    lines: Parameters<typeof readReviews>[1] = [],
  ) =>
    render(
      <SectionDetails
        picks={[{ ...section("gama"), professors: ["ANA LIMA"] }]}
        names={new Map([["MAT0025", "Cálculo 1"]])}
        reviews={readReviews(
          [
            {
              schemaVersion: 1,
              source,
              collectedAt: "2026-12-20",
              reviews: [{ ...review, ...more }],
            },
          ],
          lines,
        )}
        reviewsPublished={reviewsPublished}
        pinned={{}}
        onPin={() => undefined}
      />,
    );

  const notice =
    "As opiniões foram reescritas por IA para tornar os relatos impessoais.";
  const line = {
    course: review.course,
    professor: review.professor,
    text: "Há exercícios.",
    count: 2,
  };
  it("labels a single report and keeps the rewriting notice", () => {
    reviewed("undb", {}, true, [{ ...line, count: 1 }]);
    expect(screen.getByText("Há exercícios. · Relato individual")).toBeTruthy();
    expect(screen.getByText(notice)).toBeTruthy();
  });
  it("shows one notice beside the opinions for this pair", () => {
    reviewed("undb", {}, true, [line, { ...line, text: "Há listas." }]);
    expect(screen.getByText(notice)).toBeTruthy();
    expect(screen.getByText(/Há exercícios.*2 respostas/)).toBeTruthy();
    expect(screen.getByText(/Há listas/)).toBeTruthy();
  });
  it.each([true, false])(
    "omits the notice without visible opinions (published %s)",
    (published) => {
      reviewed(
        "undb",
        {},
        published,
        published
          ? [
              { ...line, course: "MAT0026" },
              { ...line, professor: "BIA" },
            ]
          : [line],
      );
      expect(screen.queryByText(notice)).toBeNull();
      expect(screen.queryByText(/Há exercícios/)).toBeNull();
    },
  );

  it("says how old the newest opinion is, when the source tells it", () => {
    reviewed("spreadsheet", { latest: "2026-03" });
    expect(
      screen.getByText(
        "Planilha @UnBGeral: didática 4,5 de 5, 100% recomendam · 6 avaliações, a última de março de 2026",
      ),
    ).toBeTruthy();
  });
  it.each([undefined, "2026-13", "ontem"])(
    "says nothing about the date it does not know (%s)",
    (latest) => {
      reviewed("undb", { latest });
      expect(
        screen.getByText(
          "UnDb: didática 4,5 de 5, 100% recomendam · 6 avaliações",
        ),
      ).toBeTruthy();
    },
  );
  it("tells how the course is run, with how many say it, and nothing more", () => {
    reviewed("spreadsheet", {
      traits: {
        exerciseLists: { yes: 2, of: 4 },
        attendance: { yes: 3, of: 4 },
      },
    });
    const list = screen.getByRole("list", { name: "Como é a disciplina" });
    expect([...list.children].map((item) => item.textContent)).toEqual([
      "Dizem que cobra chamada 3 de 4",
      "Falam de listas de exercícios 2 de 4",
    ]);
    cleanup();
    reviewed("spreadsheet");
    expect(
      screen.queryByRole("list", { name: "Como é a disciplina" }),
    ).toBeNull();
  });
  it("asks who took the course to review it, only where the ratings are shown", () => {
    reviewed("undb");
    expect(
      screen.getByRole("link", { name: "Avalie no UnDb" }).getAttribute("href"),
    ).toBe("https://undb.app.br");
    cleanup();
    reviewed("undb", {}, false);
    expect(screen.queryByRole("link", { name: "Avalie no UnDb" })).toBeNull();
  });
});

describe("SectionDetails seats", () => {
  it("warns that seats may be reserved when the section is outside Gama", () => {
    for (const campus of ["darcy-ribeiro", "unknown"]) {
      show(campus);
      expect(screen.getByText(/30 de 40 vagas livres/).textContent).toContain(
        "Pode haver vagas reservadas: confira no SIGAA",
      );
      cleanup();
    }
  });
  it("does not warn at Gama", () => {
    show("gama");
    expect(screen.queryByText(/vagas reservadas/)).toBeNull();
  });
});

describe("SectionDetails period", () => {
  const showPeriod = (period?: { start: string; end: string }) =>
    render(
      <SectionDetails
        picks={[{ ...section("gama"), ...(period && { period }) }]}
        names={new Map([["MAT0025", "Cálculo 1"]])}
        reviews={readReviews([])}
        pinned={{}}
        onPin={() => undefined}
      />,
    );
  it("tells the days of a part-term section", () => {
    showPeriod({ start: "2027-03-15", end: "2027-05-11" });
    expect(screen.getByText(/15\/03 a 11\/05/)).toBeTruthy();
  });
  it("says nothing of days for a whole-term section", () => {
    showPeriod();
    expect(screen.queryByText(/\d\d\/\d\d a \d\d\/\d\d/)).toBeNull();
  });
});
