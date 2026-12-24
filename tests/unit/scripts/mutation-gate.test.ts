import { describe, expect, it } from "vitest";
import {
  evaluate,
  format,
  type Report,
} from "../../../scripts/mutation-gate.mjs";

function mutants(killed: number, survived: number, extra: string[] = []) {
  const make = (status: string, line: number) => ({
    status,
    mutatorName: "ConditionalExpression",
    location: { start: { line } },
  });
  return [
    ...Array.from({ length: killed }, (_, i) => make("Killed", i + 1)),
    ...Array.from({ length: survived }, (_, i) => make("Survived", i + 100)),
    ...extra.map((status) => make(status, 999)),
  ];
}

function report(files: Record<string, ReturnType<typeof mutants>>): Report {
  return {
    files: Object.fromEntries(
      Object.entries(files).map(([name, list]) => [name, { mutants: list }]),
    ),
  };
}

const domain = (r: ReturnType<typeof evaluate>) => r[0];
const rest = (r: ReturnType<typeof evaluate>) => r[1];

describe("mutation gate", () => {
  it("passes a group exactly on its floor", () => {
    const results = evaluate(
      report({
        "src/engine/a.ts": mutants(17, 3),
        "src/health.ts": mutants(4, 1),
      }),
    );
    expect(domain(results).score).toBe(85);
    expect(domain(results).passed).toBe(true);
    expect(rest(results).score).toBe(80);
    expect(rest(results).passed).toBe(true);
  });

  it("fails a group just under its floor", () => {
    const results = evaluate(
      report({
        "src/engine/a.ts": mutants(84, 16),
        "src/health.ts": mutants(79, 21),
      }),
    );
    expect(domain(results).passed).toBe(false);
    expect(rest(results).passed).toBe(false);
  });

  it("holds the domain to 85% while the rest only needs 80%", () => {
    const results = evaluate(
      report({
        "src/engine/a.ts": mutants(82, 18),
        "src/adapters/unb/b.ts": mutants(82, 18),
      }),
    );
    expect(domain(results).passed).toBe(false);
    expect(rest(results).passed).toBe(true);
  });

  it("treats src/criteria as domain, also with Windows separators", () => {
    const results = evaluate(
      report({
        "src/criteria/x.ts": mutants(1, 9),
        "src\\engine\\y.ts": mutants(1, 9),
      }),
    );
    expect(domain(results).counted).toBe(20);
    expect(rest(results).counted).toBe(0);
  });

  it("does not take a similar folder name for the domain", () => {
    const results = evaluate(report({ "src/engineering/a.ts": mutants(1, 9) }));
    expect(domain(results).counted).toBe(0);
    expect(rest(results).counted).toBe(10);
  });

  it("counts timeouts as detected and no coverage as missed", () => {
    const results = evaluate(
      report({ "src/engine/a.ts": mutants(0, 0, ["Timeout", "NoCoverage"]) }),
    );
    expect(domain(results).score).toBe(50);
    expect(domain(results).survivors).toHaveLength(1);
  });

  it("ignores mutants that never ran as a test (compile errors, ignored)", () => {
    const results = evaluate(
      report({
        "src/engine/a.ts": mutants(1, 0, [
          "CompileError",
          "Ignored",
          "RuntimeError",
        ]),
      }),
    );
    expect(domain(results).score).toBe(100);
    expect(domain(results).counted).toBe(1);
  });

  it("passes a group that has no mutants, such as a folder that does not exist yet", () => {
    const results = evaluate(report({ "src/health.ts": mutants(1, 0) }));
    expect(domain(results).score).toBeNull();
    expect(domain(results).passed).toBe(true);
  });

  it("lists each surviving mutant with file, line and status", () => {
    const results = evaluate(report({ "src/health.ts": mutants(0, 1) }));
    expect(rest(results).survivors).toEqual([
      "src/health.ts:100 ConditionalExpression (Survived)",
    ]);
    const text = format(results);
    expect(text).toContain("| rest of src | 0.00% | 80% | 1 | FAIL |");
    expect(text).toContain(
      "| domain (src/engine, src/criteria) | no mutants | 85% | 0 | pass |",
    );
    expect(text).toContain(
      "- src/health.ts:100 ConditionalExpression (Survived)",
    );
  });
});
