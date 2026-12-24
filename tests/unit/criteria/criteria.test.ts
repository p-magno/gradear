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
    room: null,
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

describe("an hour exactly", () => {
  const onMonday = (starts: string, ends: string) =>
    section("A", "2M1", {
      meetings: [{ day: 0, block: 0, starts, ends }],
    });

  it.each([
    ["12:30", "14:00", "from 11:30 to the first class"],
    ["11:30", "13:00", "from the last class to 14:00"],
  ])("is enough for lunch: %s to %s, %s", (starts, ends) => {
    expect(judge("freeLunch", [onMonday(starts, ends)])[0]).toBe(1);
  });
});

describe("order of the sections", () => {
  it("does not matter: each day is read by the clock", () => {
    expect(
      judge("fewGaps", [section("B", "2T2"), section("A", "2M12")]),
    ).toEqual(judge("fewGaps", [section("A", "2M12"), section("B", "2T2")]));
    expect(
      judge("fewGaps", [section("B", "2T2"), section("A", "2M12")]),
    ).toEqual([0.583, "4h10 de espera entre aulas na semana"]);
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
    ).toEqual([0.5, "1 dia com uma disciplina só"]);
    expect(
      judge("compactDays", [section("A", "2M12"), section("B", "2M34")]),
    ).toEqual([1, "Nenhum dia com uma disciplina só"]);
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
  it("is neutral when the sections publish no hours", () => {
    const online = section("A", "2M1", {
      meetings: [],
      week: parseMeetingTimes("2M1").week,
    });
    expect(judge("preferredShift", [online], { shift: "morning" })[0]).toBe(
      0.5,
    );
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
  it("keeps a professor without reviews neutral next to a reviewed one", () => {
    const some = new Map([...ratings, ["DINA", { value: 1, reviews: 0 }]]);
    const professors = ["ANA", "CAIO", "DINA"];
    expect(
      judge("professorRating", [section("A", "2M1", { professors })], {
        ratings: some,
      })[0],
    ).toBe(0.633);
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
    ).toEqual([0.5, "1 de 2 disciplinas é difícil"]);
  });
  it("does not call hard a course right at the limit of 0.6", () => {
    expect(
      judge("difficultyBalance", [section("A", "2M1")], {
        difficulty: new Map([["A", 0.6]]),
      }),
    ).toEqual([1, "Nenhuma disciplina difícil"]);
  });
  it("keeps a course without data neutral next to an easy one, and says so", () => {
    expect(
      judge("difficultyBalance", [section("B", "2M1"), section("C", "3M1")], {
        difficulty,
      }),
    ).toEqual([0.75, "Nenhuma disciplina difícil (1 sem dados)"]);
  });
  it("says how many courses have no data next to a hard one", () => {
    const picks = [
      section("A", "2M1"),
      section("C", "3M1"),
      section("D", "4M1"),
    ];
    expect(judge("difficultyBalance", picks, { difficulty })).toEqual([
      0.333,
      "1 de 3 disciplinas é difícil (2 sem dados)",
    ]);
  });
  it("is neutral when no difficulty is known", () => {
    expect(judge("difficultyBalance", [section("C", "2M1")])).toEqual([
      0.5,
      "Sem dados de dificuldade: neutro",
    ]);
  });

  const HARD = [0, "1 de 1 disciplina é difícil"];
  const NOT_HARD = [1, "Nenhuma disciplina difícil"];
  const NEUTRAL = [0.5, "Sem dados de dificuldade: neutro"];
  it.each([
    ["59.99% passed", { students: 10_000, passed: 5_999 }, HARD],
    ["60% passed", { students: 10_000, passed: 6_000 }, NOT_HARD],
    ["60% of 30 students", { students: 30, passed: 18 }, NOT_HARD],
    ["30 students", { students: 30, passed: 17 }, HARD],
    ["29 students", { students: 29, passed: 0 }, NEUTRAL],
    ["nobody", { students: 0, passed: 0 }, NEUTRAL],
    ["no count of students", { passed: 0, students: undefined }, NEUTRAL],
    ["no count of who passed", { students: 100 }, NEUTRAL],
  ])("reads the official pass rate: %s", (_, rate, expected) => {
    expect(
      judge("difficultyBalance", [section("A", "2M1")], {
        passRates: new Map([["A", rate]]),
      }),
    ).toEqual(expected);
  });
  it.each([
    [
      "55% with the withdrawals, 61% without",
      { students: 100, passed: 55, withdrawn: 10 },
      NOT_HARD,
    ],
    [
      "32% with the withdrawals, 37% without",
      { students: 138, passed: 44, withdrawn: 19 },
      HARD,
    ],
    [
      "29 students without the withdrawals",
      { students: 40, passed: 5, withdrawn: 11 },
      NEUTRAL,
    ],
    [
      "30 students without the withdrawals",
      { students: 40, passed: 5, withdrawn: 10 },
      HARD,
    ],
  ])("leaves the withdrawals out: %s", (_, rate, expected) => {
    expect(
      judge("difficultyBalance", [section("A", "2M1")], {
        passRates: new Map([["A", rate]]),
      }),
    ).toEqual(expected);
  });
  it.each([
    ["hard by the opinion only", 0.7, 0.9, HARD],
    ["hard by the pass rate only", 0.2, 0.4, HARD],
    ["hard by both", 0.7, 0.4, HARD],
    ["hard by neither", 0.2, 0.9, NOT_HARD],
  ])("takes one of the two as enough: %s", (_, opinion, passed, expected) => {
    expect(
      judge("difficultyBalance", [section("A", "2M1")], {
        difficulty: new Map([["A", opinion]]),
        passRates: new Map([["A", { students: 100, passed: passed * 100 }]]),
      }),
    ).toEqual(expected);
  });
  it("keeps the opinion when the pass rate has too few students", () => {
    expect(
      judge("difficultyBalance", [section("B", "2M1")], {
        difficulty,
        passRates: new Map([["B", { students: 29, passed: 1 }]]),
      }),
    ).toEqual(NOT_HARD);
  });
});

describe("unlocks", () => {
  const picks = [section("A", "2M1"), section("B", "3M1")];
  it("counts a locked course only when nothing else is missing", () => {
    const locked = [[["A", "B"]], [["A", "C"]], [["C"], ["B"]], [["D"]]];
    expect(judge("unlocks", picks, { locked })).toEqual([
      0.5,
      "Libera 2 de 4 disciplinas para depois",
    ]);
    expect(judge("unlocks", [section("A", "2M1")], { locked })[0]).toBe(0);
  });
  it("is neutral when nothing is known to be locked", () => {
    expect(judge("unlocks", picks)).toEqual([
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
  it.each([
    [{ offered: 40, taken: 45 }, "overbooked"],
    [{ offered: 0, taken: 0 }, "offering no seat at all"],
  ])("treats %o as full: %s", (seats) => {
    expect(judge("seatsLeft", [section("A", "2M1", { seats })])).toEqual([
      0,
      "1 de 1 turma está lotada",
    ]);
  });
  it("keeps a section without data neutral next to a full one", () => {
    expect(
      judge("seatsLeft", [
        section("A", "2M1", { seats: { offered: 40, taken: 40 } }),
        section("B", "3M1"),
      ])[0],
    ).toBe(0.25);
  });
});

describe("slots to avoid", () => {
  it("counts how many of the marked slots are taken", () => {
    const { week } = parseMeetingTimes("2M12 6T45");
    expect(
      judge("avoidedSlots", [section("A", "2M1 3M1")], { avoid: week }),
    ).toEqual([0.75, "1 de 4 horários que você quer evitar tem aula"]);
  });
  it("says so when none of the marked slots is taken", () => {
    const { week } = parseMeetingTimes("6T45");
    expect(
      judge("avoidedSlots", [section("A", "2M1")], { avoid: week }),
    ).toEqual([1, "Nenhuma aula nos horários que você quer evitar"]);
  });
  it("is full when nothing is marked", () => {
    expect(judge("avoidedSlots", [section("A", "2M1")])).toEqual([
      1,
      "Você não marcou horário para evitar",
    ]);
  });
});
