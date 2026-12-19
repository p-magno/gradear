import { describe, expect, it } from "vitest";
import { type CriterionId } from "../../../src/criteria/criteria";
import {
  type DuelCandidate,
  MARGIN,
  moveTier,
  pickDuel,
  resolveDuel,
} from "../../../src/scoring/duels";
import { type Tier, CRITERION_IDS } from "../../../src/scoring/weights";

const all = (value: number) =>
  Object.fromEntries(CRITERION_IDS.map((id) => [id, value])) as Record<
    CriterionId,
    number
  >;
const tiers = (tier: Tier) =>
  Object.fromEntries(CRITERION_IDS.map((id) => [id, tier])) as Record<
    CriterionId,
    Tier
  >;
const candidate = (
  key: string,
  score: number,
  values: Partial<Record<CriterionId, number>>,
): DuelCandidate => ({ key, score, values: { ...all(0.5), ...values } });

describe("moveTier", () => {
  it("moves one row and stops at the ends", () => {
    expect(moveTier("B", 1)).toBe("A");
    expect(moveTier("B", -1)).toBe("C");
    expect(moveTier("S", 1)).toBe("S");
    expect(moveTier("off", -1)).toBe("off");
    expect(moveTier("S", -9)).toBe("off");
  });
});

describe("resolveDuel", () => {
  const chosen = all(0.5);
  const other = all(0.5);

  it("raises what the chosen one does better and lowers what it does worse", () => {
    const result = resolveDuel(
      tiers("B"),
      { ...chosen, freeDays: 1, freeLunch: 0 },
      { ...other, freeDays: 0, freeLunch: 1 },
    );
    expect(result.tiers.freeDays).toBe("A");
    expect(result.tiers.freeLunch).toBe("C");
    expect(result.tiers.fewGaps).toBe("B");
    expect(result.raised).toEqual(["freeDays"]);
    expect(result.lowered).toEqual(["freeLunch"]);
  });
  it("ignores differences below the margin", () => {
    const result = resolveDuel(
      tiers("B"),
      { ...chosen, freeDays: 0.5 + MARGIN / 2 },
      other,
    );
    expect(result.tiers).toEqual(tiers("B"));
    expect(result.raised).toEqual([]);
  });
  it("never leaves the scale", () => {
    const up = resolveDuel(
      tiers("S"),
      { ...chosen, freeDays: 1 },
      { ...other, freeDays: 0 },
    );
    expect(up.tiers.freeDays).toBe("S");
    expect(up.raised).toEqual([]);
    const down = resolveDuel(
      tiers("off"),
      { ...chosen, freeDays: 0 },
      { ...other, freeDays: 1 },
    );
    expect(down.tiers.freeDays).toBe("off");
    expect(down.lowered).toEqual([]);
  });
});

describe("floating point", () => {
  it("sees 3/5 against 2/5 as a real difference", () => {
    const result = resolveDuel(
      tiers("B"),
      { ...all(0.5), freeLunch: 3 / 5 },
      { ...all(0.5), freeLunch: 2 / 5 },
    );
    expect(result.tiers.freeLunch).toBe("A");
    const pair = pickDuel([
      candidate("a", 90, { freeLunch: 3 / 5 }),
      candidate("b", 89, { freeLunch: 2 / 5 }),
    ]);
    expect(pair).not.toBeNull();
  });
});

describe("pickDuel", () => {
  it("needs two Schedules", () => {
    expect(pickDuel([])).toBeNull();
    expect(pickDuel([candidate("a", 90, {})])).toBeNull();
  });
  it("picks the pair with the most different profiles among the best", () => {
    const pair = pickDuel([
      candidate("a", 90, { freeDays: 1, freeLunch: 0 }),
      candidate("b", 89, { freeDays: 0.9, freeLunch: 0.1 }),
      candidate("c", 88, { freeDays: 0, freeLunch: 1 }),
    ]);
    expect(pair?.map((c) => c.key)).toEqual(["a", "c"]);
  });
  it("leaves the worst ones out", () => {
    const pair = pickDuel(
      [
        candidate("a", 90, { freeDays: 0.7 }),
        candidate("b", 80, { freeDays: 0.3 }),
        candidate("z", 10, { freeDays: 0, freeLunch: 1 }),
      ],
      { top: 2 },
    );
    expect(pair?.map((c) => c.key)).toEqual(["a", "b"]);
  });
  it("skips pairs already asked", () => {
    const list = [
      candidate("a", 90, { freeDays: 1 }),
      candidate("b", 89, { freeDays: 0 }),
      candidate("c", 88, { freeDays: 0.4 }),
    ];
    const first = pickDuel(list)!;
    const next = pickDuel(list, {
      asked: new Set([
        first
          .map((c) => c.key)
          .sort()
          .join("|"),
      ]),
    });
    expect(next).not.toBeNull();
    expect(next!.map((c) => c.key)).not.toEqual(first.map((c) => c.key));
  });
  it("has nothing to ask when the Schedules are alike", () => {
    expect(
      pickDuel([candidate("a", 90, {}), candidate("b", 89, {})]),
    ).toBeNull();
  });
  it("only looks at the given Criteria", () => {
    const list = [
      candidate("a", 90, { freeDays: 1 }),
      candidate("b", 89, { freeDays: 0 }),
    ];
    expect(pickDuel(list, { ids: ["freeLunch"] })).toBeNull();
  });
});
