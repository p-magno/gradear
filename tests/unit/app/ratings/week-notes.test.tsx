// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { readReviews } from "../../../../src/adapters/unb/reviews";
import { WeekNotes, countTold } from "../../../../src/app/ratings/week-notes";
import type { Section } from "../../../../src/engine/section";

afterEach(cleanup);

const section = (course: string, professors: string[]): Section => ({
  course,
  id: "01",
  campus: "gama",
  room: null,
  seats: null,
  professors,
  ...parseMeetingTimes("35M12"),
});
const said = {
  aspect: "workload",
  count: 1,
  latest: "2026-03",
} as const;
const reviews = readReviews(
  [
    {
      schemaVersion: 1,
      source: "undb",
      collectedAt: "2026-12-20",
      reviews: [
        ["A", "ANA LIMA"],
        ["C", "CAIO INVENTADO PEREIRA NUNES"],
        ["Z", "DORA FICTICIA"],
      ].map(([course, professor]) => ({
        course,
        professor,
        count: 6,
        teaching: course === "Z" ? 0.7 : 0.9,
        recommend: course === "Z" ? 0.7 : 0.5,
        difficulty: null,
      })),
    },
  ],
  [
    {
      ...said,
      course: "A",
      professor: "ANA LIMA",
      stance: "positive",
      text: "explica bem.",
      source: "avaliaunb",
    },
    {
      ...said,
      course: "A",
      professor: "ANA LIMA",
      stance: "negative",
      text: "Prova longa.",
    },
    {
      ...said,
      course: "A",
      professor: "ANA LIMA",
      stance: "neutral",
      text: "Há listas.",
    },
  ],
);
const picks = [
  section("A", ["ANA LIMA"]),
  section("B", ["BIA SOUZA"]),
  section("C", ["CAIO INVENTADO PEREIRA NUNES"]),
  section("D", ["DORA FICTICIA"]),
  section("E", []),
];
const names = new Map([
  ["A", "Cálculo"],
  ["E", "Física"],
]);

const show = (more: Partial<Parameters<typeof WeekNotes>[0]> = {}) =>
  render(
    <WeekNotes
      picks={picks}
      names={names}
      colorOf={() => "red"}
      reviews={reviews}
      published
      {...more}
    />,
  );
const cards = () => screen.getAllByRole("button").map((b) => b.textContent);

describe("WeekNotes", () => {
  it("puts the comments on the card, one of each side, with the rating and how many more", () => {
    show();
    const card = screen.getByRole("button", { name: /Ana Lima/ });
    expect(card.textContent).toContain("“Explica bem”");
    expect(card.textContent).toContain("“Prova longa”");
    expect(card.textContent).not.toContain("Há listas");
    expect(card.textContent).toContain("didática 4,5 de 5");
    expect(card.textContent).toContain(
      "50% recomendam · 6 avaliações · mais 1 comentário",
    );
  });

  it("puts who has comments first, and the class that changed before them", () => {
    show();
    expect(cards()[0]).toContain("Ana Lima");
    cleanup();
    show({ changed: ["C"] });
    expect(cards()[0]).toContain("Caio Nunes");
    expect(cards()[0]).toContain("turma nova");
    expect(cards()[1]).not.toContain("turma nova");
  });

  it("says what a professor got elsewhere, without calling it of this course", () => {
    show();
    expect(
      screen.getByRole("button", { name: /Dora Ficticia/ }).textContent,
    ).toContain("nota 70% em outras disciplinas");
  });

  it("gives one line to who has no opinion yet and to who is not decided", () => {
    show();
    expect(screen.getByText(/Ainda sem avaliação:/).textContent).toBe(
      "Ainda sem avaliação: Bia Souza. Docente a definir: Física.",
    );
    expect(screen.queryByRole("button", { name: /Bia Souza/ })).toBeNull();
  });

  it("opens the whole of it, with the AI notice, and closes", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: /Ana Lima/ }));
    const dialog = screen.getByRole("dialog", { name: "Cálculo" });
    expect(dialog.textContent).toContain("Há listas.");
    expect(dialog.textContent).toContain("reescritos por IA");
    expect(
      within(dialog)
        .getByRole("link", { name: "De onde vêm as opiniões" })
        .getAttribute("href"),
    ).toBe("/opinioes");
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  const line = {
    ...said,
    course: "A",
    professor: "ANA LIMA",
    stance: "neutral",
    text: "Há listas.",
  } as const;
  it.each([
    ["no sentence", [], false],
    ["only AvaliaUnB", [{ ...line, source: "avaliaunb" as const }], false],
    [
      "one of the spreadsheet",
      [{ ...line, source: "avaliaunb" as const }, line],
      true,
    ],
  ])("says that some may be of another course: %s", (_, lines, told) => {
    show({
      reviews: readReviews(
        [
          {
            schemaVersion: 1,
            source: "undb",
            collectedAt: "2026-12-20",
            reviews: [
              {
                course: "A",
                professor: "ANA LIMA",
                count: 6,
                teaching: 0.9,
                recommend: 0.5,
                difficulty: null,
              },
            ],
          },
        ],
        lines,
      ),
    });
    fireEvent.click(screen.getByRole("button", { name: /Ana Lima/ }));
    const text = screen.getByRole("dialog").textContent;
    expect(text).toContain("reescritos por IA");
    expect(text?.includes("Alguns podem ser de outra disciplina")).toBe(told);
  });

  it("credits AvaliaUnB beside its sentence on the card, and links to it in what opens", () => {
    show();
    const button = screen.getByRole("button", { name: /Ana Lima/ });
    expect(button.textContent).toContain("“Explica bem” AvaliaUnB");
    fireEvent.click(button);
    expect(
      within(screen.getByRole("dialog"))
        .getByRole("link", { name: "AvaliaUnB" })
        .getAttribute("href"),
    ).toBe("https://avaliaunb.com.br");
  });

  it("names no other source, on the cards or in what they open", () => {
    const { container } = show();
    fireEvent.click(screen.getByRole("button", { name: /Ana Lima/ }));
    expect(container.textContent).not.toMatch(
      /UnDb|Planilha|WhatsApp|Questionário/,
    );
  });

  it("shows who only has habits told, and counts them", () => {
    const habits = readReviews([
      {
        schemaVersion: 1,
        source: "spreadsheet",
        collectedAt: "2026-12-20",
        reviews: [
          {
            course: "B",
            professor: "BIA SOUZA",
            count: 0,
            teaching: null,
            recommend: null,
            difficulty: null,
            traits: { attendance: { yes: 4, of: 4 } },
          },
        ],
      },
    ]);
    const week = [section("B", ["BIA SOUZA"])];
    show({ picks: week, reviews: habits });
    const card = screen.getByRole("button", { name: /Bia Souza/ });
    expect(card.textContent).toContain("Cobra chamada");
    expect(screen.queryByText(/Ainda sem avaliação/)).toBeNull();
    expect(countTold(week, habits)).toBe(1);
  });

  it("stays off while the ratings are kept off the site", () => {
    const { container } = show({ published: false });
    expect(container.textContent).toBe("");
  });

  it("counts the professors with something told, here or elsewhere", () => {
    // Ana and Caio in their courses, Dora only in another one; Bia has nothing.
    expect(countTold(picks, reviews)).toBe(3);
    expect(countTold([...picks, picks[0]], reviews)).toBe(3);
    expect(countTold([], reviews)).toBe(0);
  });
});
