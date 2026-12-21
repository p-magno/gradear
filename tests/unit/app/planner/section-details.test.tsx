// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { readPassRates } from "../../../../src/adapters/unb/pass-rates";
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
    aspect: "workload",
    stance: "neutral",
    text: "Há exercícios.",
    count: 2,
    latest: "2026-03",
  } as const;
  const groups = () => [
    ...screen.getByRole("list", { name: "Avaliação por aspecto" }).children,
  ];
  const rows = (group: Element | undefined) =>
    [...(group?.querySelectorAll("p, li") ?? [])].map(
      (item) => item.textContent,
    );

  it("tells how many back a sentence and how new it is, and keeps the rewriting notice", () => {
    reviewed("undb", {}, true, [{ ...line, count: 1, latest: "2019-11" }]);
    expect(rows(groups()[0])).toEqual([
      "Carga de trabalho",
      "1 pessoa: Há exercícios. · até nov/2019",
    ]);
    expect(screen.getByText(notice)).toBeTruthy();
  });
  it("groups by aspect, in one order, with both sides together", () => {
    reviewed("undb", {}, true, [
      { ...line, aspect: "general", text: "Turma tranquila." },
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
    expect(
      groups().map((group) => group.querySelector("p")?.textContent),
    ).toEqual(["Didática", "Avaliação e menção", "Duração e horário", "Geral"]);
    expect(rows(groups()[1])).toEqual([
      "Avaliação e menção",
      "4 pessoas: É difícil. · até mar/2026",
      "1 pessoa: É fácil. · até mar/2026",
    ]);
    expect(screen.getAllByText(notice)).toHaveLength(1);
  });
  it("puts beside each aspect what the sources count of it", () => {
    reviewed(
      "spreadsheet",
      {
        traits: {
          attendance: { yes: 3, of: 4 },
          extraPoints: { yes: 2, of: 4 },
          exerciseLists: { yes: 2, of: 4 },
          seminar: { yes: 1, of: 4 },
          oldExams: { yes: 1, of: 3 },
        },
      },
      true,
      [
        { ...line, aspect: "teaching", text: "Explica bem." },
        { ...line, aspect: "recommendation", text: "Vale a pena." },
        { ...line, aspect: "attendance", text: "Cobra chamada." },
      ],
    );
    expect(groups().map(rows)).toEqual([
      [
        "Didática",
        "Planilha @UnBGeral: 4,5 de 5",
        "2 pessoas: Explica bem. · até mar/2026",
      ],
      ["Avaliação e menção", "Falam de ponto extra 2 de 4"],
      [
        "Presença",
        "Dizem que cobra chamada 3 de 4",
        "2 pessoas: Cobra chamada. · até mar/2026",
      ],
      [
        "Carga de trabalho",
        "Falam de listas de exercícios 2 de 4",
        "Falam de seminário 1 de 4",
      ],
      ["Material e provas antigas", "Falam de provas antigas 1 de 3"],
      [
        "Recomendação",
        "Planilha @UnBGeral: 100% recomendam",
        "2 pessoas: Vale a pena. · até mar/2026",
      ],
    ]);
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
  describe("a row of the groups", () => {
    const aspects = groups;
    const fromGroups = (
      counts: { teaching: number; recommend: number; difficulty: number },
      more: object = {},
    ) =>
      reviewed("groups", {
        count: Math.max(...Object.values(counts)),
        counts,
        teaching: counts.teaching >= 3 ? 0.9 : null,
        recommend: counts.recommend >= 3 ? 1 : null,
        difficulty: counts.difficulty >= 3 ? 0.5 : null,
        ...more,
      });
    const text = () => screen.getByText(/^Grupos de WhatsApp:/).textContent;

    it("tells the people behind each number, and which are few", () => {
      fromGroups(
        { teaching: 3, recommend: 6, difficulty: 10 },
        { latest: "2026-03" },
      );
      expect(text()).toBe(
        "Grupos de WhatsApp: didática 4,5 de 5 (3 pessoas, poucas), 100% recomendam (6 pessoas), dificuldade (10 pessoas) · a última de março de 2026",
      );
      expect(screen.getByText(/^Grupos/).className).toContain("border-accent");
    });
    it("shows difficulty alone instead of saying it is too little", () => {
      fromGroups({ teaching: 0, recommend: 2, difficulty: 6 });
      expect(text()).toBe("Grupos de WhatsApp: dificuldade (6 pessoas)");
    });
    it("looks uncertain when every number is few or there is none", () => {
      fromGroups({ teaching: 4, recommend: 0, difficulty: 0 });
      expect(screen.getByText(/^Grupos/).className).toContain("border-dashed");
      cleanup();
      fromGroups({ teaching: 2, recommend: 0, difficulty: 0 });
      expect(text()).toBe("Grupos de WhatsApp: ainda é pouco para dar nota");
    });
    it("with only the routine shows it, old exams included, and no empty rating", () => {
      fromGroups(
        { teaching: 0, recommend: 0, difficulty: 0 },
        { traits: { oldExams: { yes: 3, of: 3 } } },
      );
      expect(screen.queryByText(/^Grupos de WhatsApp:/)).toBeNull();
      expect(screen.queryByText(/0 avalia/)).toBeNull();
      expect(screen.getByText(/sem avaliações/)).toBeTruthy();
      expect(rows(aspects()[0])).toEqual([
        "Material e provas antigas",
        "Falam de provas antigas 3 de 3",
      ]);
    });
  });
  it("keeps apart two sentences that only differ in their people", () => {
    const error = vi
      .spyOn(console, "error")
      .mockImplementation(() => undefined);
    reviewed("undb", {}, true, [line, { ...line, count: 3 }]);
    expect(rows(groups()[0])).toHaveLength(3);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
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
  it("shows questionnaire answers by aspect without a numeric rating", () => {
    reviewed("questionnaire", {
      count: 0,
      counts: { teaching: 0, recommend: 0, difficulty: 0 },
      teaching: null,
      recommend: null,
      difficulty: null,
      traits: {
        fairExams: { yes: 3, partly: 1, no: 0 },
        classEnd: { onTime: 2, early: 3, late: 1 },
        material: { yes: 0, of: 3 },
      },
    });
    expect(screen.queryByText(/^Questionário do Gradear:/)).toBeNull();
    expect(groups().map(rows)).toEqual([
      [
        "Avaliação e menção",
        "Provas cobram o que foi dado 3 sim · 1 em parte · 0 não",
      ],
      [
        "Duração e horário",
        "Término das aulas 2 no horário · 3 antes · 1 depois",
      ],
      ["Material e provas antigas", "Dizem que o material basta 0 de 3"],
    ]);
  });
  it("names the source of a count only when two of them count the same", () => {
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
                    ? { attendance: { yes: 1, partly: 2, no: 3 } }
                    : traits,
              },
            ],
          })),
        )}
        pinned={{}}
        onPin={() => undefined}
      />,
    );
    expect(screen.getByText(/^Grupos de WhatsApp: didática/)).toBeTruthy();
    expect(rows(groups()[0])).toEqual([
      "Presença",
      "Dizem que cobra chamada 3 de 4 · Planilha @UnBGeral",
      "Dizem que cobra chamada 3 de 4 · Grupos de WhatsApp",
      "Faz chamada 1 sim · 2 às vezes · 3 não · Questionário do Gradear",
    ]);
  });
  it("shows no aspect without a count or a sentence", () => {
    reviewed("spreadsheet");
    expect(
      screen.queryByRole("list", { name: "Avaliação por aspecto" }),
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
        "Aprovação na disciplina: 76% · oficial · UnB · LAI · Tamburetei, 2024–2025",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText("Aprovação 78% · provisório · 9 alunos"),
    ).toBeTruthy();
  });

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
