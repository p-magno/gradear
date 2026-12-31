import { describe, expect, it } from "vitest";
import {
  versionLabel,
  versionName,
} from "../../../../src/app/entry/version-name";
import type { Curriculum } from "../../../../src/curriculum/read";

const numbered = (code: string) => ({ code }) as Curriculum;
const unnumbered = (
  code: string,
  term: string,
  type: "bachelor" | "teaching" | null = null,
  old = false,
) => ({ code, unnumbered: { term, type, old } }) as Curriculum;

describe("versionName", () => {
  it("is the code when SIGAA gives one", () => {
    expect(versionName(numbered("6360/2"), [])).toBe("6360/2");
    expect(versionName(numbered("8150/1"), [])).toBe("8150/1");
  });

  it.each([
    [unnumbered("a-2024.2", "2024.2", "teaching"), "2024.2 licenciatura"],
    [unnumbered("a-2019.2", "2019.2", "bachelor"), "2019.2 bacharelado"],
    [unnumbered("a-2016.1", "2016.1"), "2016.1"],
    // 3417 and 3476 have a shift that a public document confirms; 8311 does not.
    [unnumbered("3417-antiga-2-2019.2", "2019.2", null, true), "2019.2 diurno"],
    [
      unnumbered("3476-antiga-2-2017.1", "2017.1", null, true),
      "2017.1 noturno",
    ],
    [unnumbered("8311-antiga-2-2016.1", "2016.1", null, true), "2016.1"],
  ])("is the term and what tells it apart, without a number", (one, name) => {
    expect(versionName(one, [one])).toBe(name);
  });

  it("numbers the second of two that would read the same", () => {
    const twins = [
      unnumbered("a-2019.2", "2019.2"),
      unnumbered("b-2019.2", "2019.2"),
      unnumbered("c-2019.2", "2019.2", "bachelor"),
    ];
    expect(twins.map((one) => versionName(one, twins))).toEqual([
      "2019.2",
      "2019.2 (2)",
      "2019.2 bacharelado",
    ]);
  });
});

describe("versionLabel", () => {
  it("keeps the shift and the mark of the current one beside a code", () => {
    expect(versionLabel(numbered("8150/1"), [], true)).toBe(
      "8150/1 noturno (atual)",
    );
    expect(versionLabel(numbered("8117/1"), [], false)).toBe("8117/1 diurno");
    expect(versionLabel(numbered("6360/2"), [], true)).toBe("6360/2 (atual)");
  });

  it("says the shift of one without a number only once", () => {
    const one = unnumbered("3417-antiga-2-2019.2", "2019.2", null, true);
    expect(versionLabel(one, [one], false)).toBe("2019.2 diurno");
  });
});
