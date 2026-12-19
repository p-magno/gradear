// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type DuelOption, Duel } from "../../../../src/app/planner/duel";
import type { CriterionId } from "../../../../src/criteria/criteria";
import { type Tier, CRITERION_IDS } from "../../../../src/scoring/weights";

afterEach(cleanup);

const base = Object.fromEntries(CRITERION_IDS.map((id) => [id, 0.5])) as Record<
  CriterionId,
  number
>;
const tiers = Object.fromEntries(
  CRITERION_IDS.map((id) => [id, "B"]),
) as Record<CriterionId, Tier>;
const options: DuelOption[] = [
  {
    key: "a",
    score: 90,
    summary: "seg e qua de manhã",
    values: { ...base, freeDays: 1, freeLunch: 0 },
  },
  {
    key: "b",
    score: 88,
    summary: "ter e qui à tarde",
    values: { ...base, freeDays: 0, freeLunch: 1 },
  },
];

describe("Duel", () => {
  it("shows two Schedules and what each is better at", () => {
    render(
      <Duel
        options={options}
        tiers={tiers}
        onApply={() => {}}
        onClose={() => {}}
      />,
    );
    expect(
      screen.getByRole("group", { name: "Grade A" }).textContent,
    ).toContain("seg e qua de manhã");
    expect(
      screen.getByRole("group", { name: "Grade A" }).textContent,
    ).toContain("Dias livres");
    expect(
      screen.getByRole("group", { name: "Grade B" }).textContent,
    ).toContain("Almoço livre");
  });
  it("applies the choice and says what changed", () => {
    const onApply = vi.fn();
    render(
      <Duel
        options={options}
        tiers={tiers}
        onApply={onApply}
        onClose={() => {}}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Prefiro esta: Grade A" }),
    );
    const next = onApply.mock.calls[0][0];
    expect(next.freeDays).toBe("A");
    expect(next.freeLunch).toBe("C");
    expect(screen.getByRole("status").textContent).toContain("Dias livres");
  });
  it("does not ask the same pair twice", () => {
    render(
      <Duel
        options={options}
        tiers={tiers}
        onApply={() => {}}
        onClose={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Pular" }));
    expect(screen.getByText(/Não há mais perguntas/)).toBeTruthy();
  });
  it("has nothing to ask with a single Schedule", () => {
    render(
      <Duel
        options={[options[0]]}
        tiers={tiers}
        onApply={() => {}}
        onClose={() => {}}
      />,
    );
    expect(screen.getByRole("status").textContent).toContain("parecidas");
  });
  it("closes", () => {
    const onClose = vi.fn();
    render(
      <Duel
        options={options}
        tiers={tiers}
        onApply={() => {}}
        onClose={onClose}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalled();
  });
});
