import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { CriterionId } from "../../src/criteria/criteria";
import { moveTier, pickDuel, resolveDuel } from "../../src/scoring/duels";
import { type Tier, CRITERION_IDS, TIERS } from "../../src/scoring/weights";

const TIER_NAMES = Object.keys(TIERS) as Tier[];
const rank = (tier: Tier) => TIER_NAMES.indexOf(tier);
const tiers = fc
  .tuple(...CRITERION_IDS.map(() => fc.constantFrom(...TIER_NAMES)))
  .map(
    (list) =>
      Object.fromEntries(CRITERION_IDS.map((id, i) => [id, list[i]])) as Record<
        CriterionId,
        Tier
      >,
  );
const values = fc
  .tuple(...CRITERION_IDS.map(() => fc.double({ min: 0, max: 1, noNaN: true })))
  .map(
    (list) =>
      Object.fromEntries(CRITERION_IDS.map((id, i) => [id, list[i]])) as Record<
        CriterionId,
        number
      >,
  );

describe("duels", () => {
  it("always leaves valid tiers", () => {
    fc.assert(
      fc.property(tiers, values, values, (start, a, b) => {
        const { tiers: next } = resolveDuel(start, a, b);
        for (const id of CRITERION_IDS) expect(TIER_NAMES).toContain(next[id]);
      }),
    );
  });

  it("choosing the same Schedule again never undoes an earlier move", () => {
    fc.assert(
      fc.property(
        tiers,
        values,
        values,
        fc.integer({ min: 1, max: 12 }),
        (start, a, b, times) => {
          let current = start;
          for (let i = 0; i < times; i++) {
            const { tiers: next } = resolveDuel(current, a, b);
            for (const id of CRITERION_IDS) {
              const before = rank(current[id]) - rank(start[id]);
              const after = rank(next[id]) - rank(start[id]);
              // the direction of the first move is kept: no oscillation
              expect(
                Math.sign(after) * Math.sign(before || after),
              ).toBeGreaterThanOrEqual(0);
              expect(Math.abs(after)).toBeGreaterThanOrEqual(Math.abs(before));
            }
            current = next;
          }
        },
      ),
    );
  });

  it("converges after at most one move per row", () => {
    fc.assert(
      fc.property(tiers, values, values, (start, a, b) => {
        let current = start;
        for (let i = 0; i < TIER_NAMES.length; i++)
          current = resolveDuel(current, a, b).tiers;
        expect(resolveDuel(current, a, b).tiers).toEqual(current);
      }),
    );
  });

  it("choosing the other Schedule moves the opposite way", () => {
    fc.assert(
      fc.property(values, values, (a, b) => {
        const middle = Object.fromEntries(
          CRITERION_IDS.map((id) => [id, "B"]),
        ) as Record<CriterionId, Tier>;
        const forward = resolveDuel(middle, a, b);
        const backward = resolveDuel(middle, b, a);
        expect([...backward.raised].sort()).toEqual(
          [...forward.lowered].sort(),
        );
      }),
    );
  });

  it("moveTier stays on the scale", () => {
    fc.assert(
      fc.property(
        fc.constantFrom(...TIER_NAMES),
        fc.integer({ min: -9, max: 9 }),
        (tier, steps) => {
          expect(TIER_NAMES).toContain(moveTier(tier, steps));
        },
      ),
    );
  });

  it("pickDuel returns two different candidates among the best", () => {
    fc.assert(
      fc.property(
        fc.array(fc.tuple(fc.integer({ min: 0, max: 100 }), values), {
          minLength: 0,
          maxLength: 12,
        }),
        (list) => {
          const candidates = list.map(([score, v], i) => ({
            key: String(i),
            score,
            values: v,
          }));
          const pair = pickDuel(candidates, { top: 5 });
          if (pair) {
            expect(pair[0].key).not.toBe(pair[1].key);
            const best = [...candidates]
              .sort((x, y) => y.score - x.score)
              .slice(0, 5)
              .map((c) => c.key);
            expect(best).toContain(pair[0].key);
            expect(best).toContain(pair[1].key);
          }
        },
      ),
    );
  });
});
