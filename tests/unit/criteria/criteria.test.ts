import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import {
  type Context,
  type CriterionId,
  CRITERIA,
  NO_CONTEXT,
} from "../../../src/criteria/criteria";
import { factsOf } from "../../../src/criteria/facts";
import type { Section } from "../../../src/engine/section";

function section(
  course: string,
  times: string,
  extra: Partial<Section> = {},
): Section {
  return {
    course,
    id: "01",
    campus: "gama",
    professors: [],
    seats: null,
    ...parseMeetingTimes(times),
    ...extra,
  };
}
function judge(
  id: CriterionId,
  picks: Section[],
  context: Partial<Context> = {},
) {
  const facts = factsOf(picks);
  const all = { ...NO_CONTEXT, ...context };
  const { measure, explain } = CRITERIA[id];
  return [Number(measure(facts, all).toFixed(3)), explain(facts, all)] as const;
}

describe("free lunch", () => {
  it("counts the days with an hour free around noon", () => {
    expect(
      judge("freeLunch", [
        section("A", "2M345"), // ends at 12:55, the next class is at 14:00
        section("B", "2T2"),
        section("C", "3M5 3T1"), // nothing free from 12:00 to 13:50
      ]),
    ).toEqual([0.5, "Almoço livre em 1 de 2 dias com aula"]);
  });
  it("is full when every day has lunch", () => {
    expect(judge("freeLunch", [section("A", "24M12")])).toEqual([
      1,
      "Almoço livre em 2 de 2 dias com aula",
    ]);
  });
});

describe("free days", () => {
  it.each([
    ["23456M1", 0, "Nenhum dia livre de segunda a sexta"],
    ["2345M1", 0.333, "1 dia livre de segunda a sexta"],
    ["24M1", 1, "3 dias livres de segunda a sexta"],
    ["2M1", 1, "4 dias livres de segunda a sexta"],
    ["7M1", 1, "5 dias livres de segunda a sexta"],
  ])("%s", (times, value, text) => {
    expect(judge("freeDays", [section("A", times)])).toEqual([value, text]);
  });
});

describe("no weekend", () => {
  it("is all or nothing", () => {
    expect(judge("noWeekend", [section("A", "6M1")])).toEqual([
      1,
      "Sem aula no sábado",
    ]);
    expect(judge("noWeekend", [section("A", "7M1")])).toEqual([
      0,
      "Tem aula no sábado",
    ]);
  });
});

describe("few gaps", () => {
  it("does not count the ten minutes between two classes", () => {
    expect(judge("fewGaps", [section("A", "2M1234")])).toEqual([
      1,
      "Nenhum buraco entre as aulas",
    ]);
  });
  it("adds the waiting time of the whole week", () => {
    // 09:50 to 14:00 on Monday and on Wednesday: 8 h 20 min
    expect(
      judge("fewGaps", [section("A", "24M12"), section("B", "24T23")]),
    ).toEqual([0.167, "8h20 de espera entre aulas na semana"]);
  });
  it("never goes below zero", () => {
    expect(
      judge("fewGaps", [section("A", "23456M1"), section("B", "23456N1")])[0],
    ).toBe(0);
  });
});

describe("compact days", () => {
  it("lowers the value for each trip made for one class only", () => {
    expect(
      judge("compactDays", [section("A", "24M12"), section("B", "2M34")]),
    ).toEqual([0.5, "1 dia com uma aula só"]);
    expect(
      judge("compactDays", [section("A", "2M12"), section("B", "2M34")]),
    ).toEqual([1, "Nenhum dia com uma aula só"]);
  });
});

describe("longest run of classes", () => {
  it.each([
    ["2M1234", 1, "No máximo 4 aulas seguidas"],
    ["2M12345", 0.75, "No máximo 5 aulas seguidas"],
    ["2M12345 2T12345", 0, "No máximo 10 aulas seguidas"],
    ["2M12 2T12", 1, "No máximo 2 aulas seguidas"],
  ])("%s", (times, value, text) => {
    expect(judge("shortRuns", [section("A", times)])).toEqual([value, text]);
  });
});

describe("preferred shift", () => {
  const picks = [
    section("A", "2M12"),
    section("B", "2T2"),
    section("C", "2N1"),
  ];
  it.each([
    ["morning", 0.5, "2 de 4 aulas de manhã"],
    ["afternoon", 0.25, "1 de 4 aulas à tarde"],
    ["evening", 0.25, "1 de 4 aulas à noite"],
  ] as const)("%s", (shift, value, text) => {
    expect(judge("preferredShift", picks, { shift })).toEqual([value, text]);
  });
  it("is neutral without a preference", () => {
    expect(judge("preferredShift", picks)).toEqual([
      0.5,
      "Você não escolheu um turno",
    ]);
  });
});

describe("professor rating", () => {
  const ratings = new Map([
    ["ANA", { value: 0.9, reviews: 8 }],
    ["BIA", { value: 0.5, reviews: 3 }],
  ]);
  it("averages the professors of each section, then the sections", () => {
    expect(
      judge(
        "professorRating",
        [
          section("A", "2M1", { professors: ["ANA", "BIA"] }),
          section("B", "3M1", { professors: ["ANA"] }),
        ],
        { ratings },
      ),
    ).toEqual([
      0.8,
      "Nota média dos professores: 80% (2 de 2 turmas com avaliação)",
    ]);
  });
  it("is neutral, never negative, for a professor with no reviews", () => {
    expect(
      judge(
        "professorRating",
        [section("A", "2M1", { professors: ["CAIO"] })],
        {
          ratings,
        },
      ),
    ).toEqual([0.5, "Nenhum professor com avaliação: neutro"]);
  });
});

describe("difficulty balance", () => {
  const difficulty = new Map([
    ["A", 0.9],
    ["B", 0.2],
  ]);
  it("counts the hard courses", () => {
    expect(
      judge("difficultyBalance", [section("A", "2M1"), section("B", "3M1")], {
        difficulty,
      }),
    ).toEqual([0.5, "1 de 2 matérias é difícil"]);
  });
  it("is neutral when no difficulty is known", () => {
    expect(judge("difficultyBalance", [section("C", "2M1")])).toEqual([
      0.5,
      "Sem dados de dificuldade: neutro",
    ]);
  });
});

describe("unlocks", () => {
  const unlocks = new Map([
    ["A", 3],
    ["B", 1],
  ]);
  it("compares with everything that could be unlocked", () => {
    expect(judge("unlocks", [section("A", "2M1")], { unlocks })).toEqual([
      0.75,
      "Libera 3 matérias para depois",
    ]);
  });
  it("is neutral when nothing is known to be unlocked", () => {
    expect(judge("unlocks", [section("C", "2M1")])).toEqual([
      0.5,
      "Sem dados de pré-requisitos: neutro",
    ]);
  });
});

describe("seats left", () => {
  it("averages the free share of each section", () => {
    expect(
      judge("seatsLeft", [
        section("A", "2M1", { seats: { offered: 40, taken: 40 } }),
        section("B", "3M1", { seats: { offered: 40, taken: 10 } }),
      ]),
    ).toEqual([0.375, "1 de 2 turmas está lotada"]);
  });
  it("is neutral for a section that publishes no seats", () => {
    expect(judge("seatsLeft", [section("A", "2M1")])).toEqual([
      0.5,
      "Sem dados de vagas: neutro",
    ]);
  });
  it("does not go below zero when a section is overbooked", () => {
    expect(
      judge("seatsLeft", [
        section("A", "2M1", { seats: { offered: 40, taken: 45 } }),
      ])[0],
    ).toBe(0);
  });
});

describe("slots to avoid", () => {
  it("counts how many of the marked slots are taken", () => {
    const { week } = parseMeetingTimes("2M12 6T45");
    expect(
      judge("avoidedSlots", [section("A", "2M1 3M1")], { avoid: week }),
    ).toEqual([0.75, "1 de 4 horários que você quer evitar tem aula"]);
  });
  it("is full when nothing is marked", () => {
    expect(judge("avoidedSlots", [section("A", "2M1")])).toEqual([
      1,
      "Você não marcou horário para evitar",
    ]);
  });
});
