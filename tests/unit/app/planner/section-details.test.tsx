// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { readPassRates } from "../../../../src/adapters/unb/pass-rates";
import { readReviews } from "../../../../src/adapters/unb/reviews";
import { ProfessorReviews } from "../../../../src/app/ratings/professor-reviews";
import { SectionDetails } from "../../../../src/app/planner/section-details";
import type { Section } from "../../../../src/engine/section";

vi.mock("../../../../src/app/planner/workspace", () => ({
  useWorkspace: () => ({ offering: { term: "2027.1" } }),
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const section = (campus: string): Section => ({
  course: "MAT0025",
  id: "01",
  campus,
  room: null,
  seats: { offered: 40, taken: 10 },
  professors: [],
  ...parseMeetingTimes("35M12"),
});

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
    "Comentários de estudantes, reescritos por IA ou montados das respostas de um formulário, sem identificar ninguém.";
  const line = {
    course: review.course,
    professor: review.professor,
    aspect: "workload",
    stance: "neutral",
    text: "Há exercícios.",
    count: 2,
    latest: "2026-03",
  } as const;
  const card = () => screen.getByRole("article");
  const sentences = () =>
    [...card().querySelectorAll("ul:not([aria-label]) li")].map(
      (item) => item.textContent,
    );
  const habits = () =>
    [...screen.getByRole("list", { name: "Como são as aulas" }).children].map(
      (item) => item.textContent,
    );
  const sources = /UnDb|Planilha|WhatsApp|Questionário/;

  it("tells how many back a sentence and how new it is, and keeps the rewriting notice", () => {
    reviewed("undb", {}, true, [{ ...line, count: 1, latest: "2019-11" }]);
    expect(sentences()).toEqual([
      "Carga de trabalho · Relato de uma pessoa · nov/2019Há exercícios.",
    ]);
    cleanup();
    reviewed("undb", {}, true, [line]);
    expect(sentences()).toEqual([
      "Carga de trabalho · 2 relatos · mar/2026Há exercícios.",
    ]);
    expect(screen.getByText(notice, { exact: false })).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "De onde vêm as opiniões" })
        .getAttribute("href"),
    ).toBe("/opinioes");
  });
  it.each([
    ["no sentence", [], false],
    ["only AvaliaUnB", [{ ...line, source: "avaliaunb" as const }], false],
    [
      "one of the spreadsheet",
      [{ ...line, source: "avaliaunb" as const }, line],
      true,
    ],
  ])("says that some may be of another course: %s", (_, lines, told) => {
    reviewed("undb", {}, true, lines);
    const text = screen.getByText(notice, { exact: false }).textContent;
    expect(text?.includes("Alguns podem ser de outra disciplina")).toBe(told);
  });
  it("credits AvaliaUnB with its name, a link and how many ratings are from there", () => {
    reviewed("avaliaunb", { count: 4 }, true, [
      { ...line, count: 1, latest: "2026-11", source: "avaliaunb" },
    ]);
    expect(sentences()).toEqual([
      "Carga de trabalho · Relato de uma pessoa · nov/2026 · AvaliaUnBHá exercícios.",
    ]);
    expect(card().textContent).toContain("4 avaliações do AvaliaUnB");
    const links = screen.getAllByRole("link", { name: "AvaliaUnB" });
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "https://avaliaunb.com.br",
      "https://avaliaunb.com.br",
    ]);
  });
  it.each([
    [7, 0.9, "Entre elas, 7 avaliações do AvaliaUnB"],
    [1, null, "Fora da nota, por ser pouco: 1 avaliação do AvaliaUnB"],
  ])(
    "does not count %i of AvaliaUnB in a total they are not in",
    (count, teaching, told) => {
      const file = (source: string, more: object) => ({
        schemaVersion: 1,
        source,
        collectedAt: "2026-12-22",
        reviews: [{ ...review, ...more }],
      });
      render(
        <ProfessorReviews
          course={review.course}
          professor={review.professor}
          reviews={readReviews([
            file("undb", { count: 5 }),
            file("avaliaunb", {
              count,
              teaching,
              recommend: null,
              difficulty: null,
            }),
          ])}
        />,
      );
      expect(card().textContent).toContain(told);
    },
  );
  it("adds AvaliaUnB to a source that tells the other number", () => {
    const file = (source: string, more: object) => ({
      schemaVersion: 1,
      source,
      collectedAt: "2026-12-22",
      reviews: [{ ...review, difficulty: null, ...more }],
    });
    render(
      <ProfessorReviews
        course={review.course}
        professor={review.professor}
        reviews={readReviews([
          file("undb", { count: 5, teaching: null }),
          file("avaliaunb", { count: 4, recommend: null }),
        ])}
      />,
    );
    expect(card().textContent).toContain("9 avaliações");
    expect(card().textContent).toContain(
      "Entre elas, 4 avaliações do AvaliaUnB",
    );
  });
  it("puts first what more people back, with both sides, and hides the rest until asked", () => {
    reviewed("undb", {}, true, [
      { ...line, aspect: "general", text: "turma tranquila." },
      {
        ...line,
        aspect: "grading",
        stance: "positive",
        count: 1,
        text: "É fácil.",
      },
      { ...line, aspect: "schedule", text: "Acaba cedo." },
      {
        ...line,
        aspect: "grading",
        stance: "negative",
        count: 4,
        text: "É difícil.",
      },
      { ...line, aspect: "teaching", stance: "positive", text: "Explica bem." },
    ]);
    expect(sentences()).toEqual([
      "Provas e menção · 4 relatos · mar/2026É difícil.",
      "Aulas · 2 relatos · mar/2026Explica bem.",
      "Horário · 2 relatos · mar/2026Acaba cedo.",
      "Geral · 2 relatos · mar/2026Turma tranquila.",
      "Provas e menção · Relato de uma pessoa · mar/2026É fácil.",
    ]);
    const more = screen.getByText("Ver mais 1").closest("details")!;
    expect(more.open).toBe(false);
    expect(more.textContent).toContain("É fácil.");
    expect(screen.getAllByText(notice, { exact: false })).toHaveLength(1);
  });
  it("never says that two reports are of two people, not even those of AvaliaUnB", () => {
    reviewed("avaliaunb", {}, true, [
      { ...line, count: 3, source: "avaliaunb" },
    ]);
    expect(sentences()).toEqual([
      "Carga de trabalho · 3 relatos · mar/2026 · AvaliaUnBHá exercícios.",
    ]);
    expect(card().textContent).not.toMatch(/pessoas/);
  });
  it("adds up what the sources count of the classes, without naming them", () => {
    const traits = { attendance: { yes: 3, of: 4 } };
    render(
      <SectionDetails
        picks={[{ ...section("gama"), professors: ["ANA LIMA"] }]}
        names={new Map([["MAT0025", "Cálculo 1"]])}
        reviews={readReviews(
          ["spreadsheet", "groups", "questionnaire"].map((source) => ({
            schemaVersion: 1,
            source,
            collectedAt: "2026-12-20",
            reviews: [
              {
                ...review,
                traits:
                  source === "questionnaire"
                    ? {
                        attendance: { yes: 1, partly: 2, no: 3 },
                        classEnd: { onTime: 2, early: 3, late: 1 },
                      }
                    : traits,
              },
            ],
          })),
        )}
        pinned={{}}
        onPin={() => undefined}
      />,
    );
    expect(habits()).toEqual([
      "Aula termina no horário 2 de 6 · 3 antes · 1 depois",
      "Cobra chamada 7 de 14 · 2 às vezes",
    ]);
    expect(card().textContent).not.toMatch(sources);
  });
  it.each([true, false])(
    "shows no sentence of another course or professor, nor any while unpublished (published %s)",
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
      expect(screen.queryByText(/Há exercícios/)).toBeNull();
      if (!published) {
        expect(screen.queryByText(notice, { exact: false })).toBeNull();
        expect(screen.queryByText(/didática|avaliações|recomendam/)).toBeNull();
      }
    },
  );

  it("says how old the newest opinion is, when the source tells it", () => {
    reviewed("spreadsheet", { latest: "2026-03" });
    expect(screen.getByText("didática 4,5 de 5")).toBeTruthy();
    expect(
      screen.getByText("100% recomendam · 6 avaliações · até mar/2026"),
    ).toBeTruthy();
    expect(card().textContent).not.toMatch(sources);
  });
  it("says when the reviews are few, or too few for a rating", () => {
    reviewed("groups", { count: 4 });
    expect(
      screen.getByText("100% recomendam · 4 avaliações, ainda poucas"),
    ).toBeTruthy();
    cleanup();
    reviewed("groups", { count: 2, teaching: null, recommend: null });
    expect(
      screen.getByText("2 avaliações · a nota exige 3 da mesma fonte"),
    ).toBeTruthy();
    expect(screen.queryByText(/didática/)).toBeNull();
  });
  it("with only the routine shows it, old exams included, and no empty rating", () => {
    reviewed("questionnaire", {
      count: 0,
      teaching: null,
      recommend: null,
      difficulty: null,
      traits: { oldExams: { yes: 3, of: 3 } },
    });
    expect(habits()).toEqual(["Usa provas antigas 3 de 3"]);
    expect(screen.queryByText(/0 avalia/)).toBeNull();
    expect(screen.getByText("Ainda sem avaliação")).toBeTruthy();
  });
  it("keeps apart two sentences that only differ in their people", () => {
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    reviewed("undb", {}, true, [line, { ...line, count: 3 }]);
    expect(sentences()).toHaveLength(2);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });
  it.each([undefined, "2026-13", "ontem"])(
    "says nothing about the date it does not know (%s)",
    (latest) => {
      reviewed("undb", { latest });
      expect(screen.getByText("100% recomendam · 6 avaliações")).toBeTruthy();
    },
  );
  it("shows no list of habits without a count", () => {
    reviewed("spreadsheet");
    expect(
      screen.queryByRole("list", { name: "Como são as aulas" }),
    ).toBeNull();
  });
  it("says where the opinions come from only where the ratings are shown", () => {
    reviewed("undb");
    expect(
      screen.getByRole("link", { name: "De onde vêm as opiniões" }),
    ).toBeTruthy();
    cleanup();
    reviewed("undb", {}, false);
    expect(
      screen.queryByRole("link", { name: "De onde vêm as opiniões" }),
    ).toBeNull();
  });
});

describe("SectionDetails seats", () => {
  const showSeats = (
    instant: string,
    seats: Section["seats"],
    campuses = ["gama", "darcy-ribeiro", "unknown"],
  ) => {
    vi.useFakeTimers({ now: new Date(instant) });
    render(
      <SectionDetails
        picks={campuses.map((campus, i) => ({
          ...section(campus),
          course: `MAT002${i}`,
          seats,
        }))}
        names={new Map()}
        reviews={readReviews([])}
        pinned={{}}
        onPin={() => undefined}
      />,
    );
  };
  const seats = { offered: 40, taken: 10 };

  it("explains the seats once, not in each section", () => {
    showSeats("2027-03-06T10:00:00-03:00", seats);
    expect(screen.getAllByText(/30 de 40 vagas livres/)).toHaveLength(3);
    expect(screen.getAllByText(/reservada/)).toHaveLength(1);
  });
  it("warns of reserved seats in the second round also when every section is at Gama", () => {
    showSeats("2027-03-06T10:00:00-03:00", seats, ["gama", "gama"]);
    expect(screen.getAllByText(/podem ser reservadas/)).toHaveLength(1);
  });
  it("speaks of no reservation in the extraordinary enrollment", () => {
    showSeats("2027-03-12T10:00:00-03:00", seats);
    expect(screen.queryByText(/reservada/)).toBeNull();
    expect(screen.getAllByText(/ordem de chegada/)).toHaveLength(1);
  });
  it("explains nothing while no section shows its seats", () => {
    showSeats("2027-02-25T10:00:00-03:00", null);
    expect(screen.queryByText(/reservada/)).toBeNull();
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

describe("SectionDetails pass rates", () => {
  const renderWithRates = (rates: readonly object[], reviewsPublished = true) =>
    render(
      <SectionDetails
        picks={[{ ...section("gama"), professors: ["ANA LIMA"] }]}
        names={new Map([["MAT0025", "Cálculo 1"]])}
        reviews={readReviews([])}
        passRates={readPassRates({
          schemaVersion: 1,
          collectedAt: "2026-12-21",
          rates,
        })}
        reviewsPublished={reviewsPublished}
        pinned={{}}
        onPin={() => undefined}
      />,
    );

  it("shows provisional professor pass rate and official course pass rate when reviews are published", () => {
    renderWithRates([
      {
        course: "MAT0025",
        professor: null,
        students: 200,
        passed: 152,
        provisional: false,
        source: "LAI · Tamburetei, 2024–2025",
      },
      {
        course: "MAT0025",
        professor: "ANA LIMA",
        students: 9,
        passed: 7,
        usualSeats: 40,
        provisional: true,
      },
    ]);
    expect(
      screen.getByText(
        "Aprovação na disciplina: 76% · 200 alunos · oficial · UnB · LAI · Tamburetei, 2024–2025",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText("Aprovação 78% · provisório · 9 alunos"),
    ).toBeTruthy();
  });

  it.each([true, false])(
    "shows the percentages beside the rate only while published (%s)",
    (published) => {
      render(
        <SectionDetails
          picks={[section("gama")]}
          names={new Map([["MAT0025", "Cálculo 1"]])}
          reviews={readReviews([])}
          passRates={readPassRates({
            schemaVersion: 1,
            collectedAt: "2026-12-24",
            rates: [
              {
                course: "MAT0025",
                professor: null,
                students: 1470,
                passed: 717,
                provisional: false,
                source: "2022.1",
              },
            ],
            percentages: [
              {
                course: "MAT0025",
                measure: "passed",
                source: "pedido 1",
                terms: [{ term: "2025.2", percent: 44 }],
              },
            ],
          })}
          reviewsPublished={published}
          pinned={{}}
          onPin={() => undefined}
        />,
      );
      const shown = (text: RegExp) => screen.queryAllByText(text).length;
      expect(shown(/^Aprovação na disciplina: 49% · 1470 alunos/)).toBe(
        Number(published),
      );
      expect(shown(/^Aprovação na disciplina em 2025.2: 44%/)).toBe(
        Number(published),
      );
    },
  );

  it("shows official professor pass rate when available", () => {
    renderWithRates([
      {
        course: "MAT0025",
        professor: "ANA LIMA",
        students: 240,
        passed: 192,
        provisional: false,
      },
    ]);
    expect(
      screen.getByText("Aprovação 80% · 240 alunos · oficial · UnB"),
    ).toBeTruthy();
  });

  it("hides pass rates when reviewsPublished is false", () => {
    renderWithRates(
      [
        {
          course: "MAT0025",
          professor: null,
          students: 200,
          passed: 152,
          provisional: false,
          source: "LAI · Tamburetei, 2024–2025",
        },
        {
          course: "MAT0025",
          professor: "ANA LIMA",
          students: 9,
          passed: 7,
          usualSeats: 40,
          provisional: true,
        },
      ],
      false,
    );
    expect(screen.queryByText(/Aprovação/)).toBeNull();
  });
});
