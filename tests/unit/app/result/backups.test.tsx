// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { Backups } from "../../../../src/app/result/backups";
import { NO_CONTEXT } from "../../../../src/criteria/criteria";
import type { Section } from "../../../../src/engine/section";
import type { PlanRequest } from "../../../../src/planner/plan";
import { weightsFromPoints } from "../../../../src/scoring/weights";

afterEach(cleanup);

const section = (
  course: string,
  id: string,
  times: string,
  more: Partial<Section> = {},
): Section => ({
  course,
  id,
  campus: "gama",
  professors: [],
  room: "S1",
  seats: null,
  ...parseMeetingTimes(times),
  ...more,
});
const a1 = section("A", "01", "24M12");
const a2 = section("A", "02", "7M12", { seats: { offered: 40, taken: 30 } });
const b1 = section("B", "01", "35M12");
const request: PlanRequest = {
  candidates: [
    { code: "A", credits: 4, sections: [a1, a2] },
    { code: "B", credits: 4, sections: [b1] },
  ],
  credits: { min: 1, max: 24 },
  required: [],
  keep: 1,
  weights: weightsFromPoints({ noWeekend: 1 }),
  context: NO_CONTEXT,
};
const names = new Map([
  ["A", "Cálculo"],
  ["B", "Física"],
]);
const props = { picks: [a1, b1], request, names, score: 100 };

describe("Backups", () => {
  it("shows what comes in, what leaves and how the score changes, and swaps nothing yet", () => {
    const onSwap = vi.fn();
    render(<Backups {...props} onSwap={onSwap} onList={() => {}} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Plano B para Cálculo" }),
    );
    const panel = screen.getByRole("dialog");
    expect(panel.textContent).toContain("Sai a turma 01");
    expect(panel.textContent).toContain("Entra a turma 02");
    expect(panel.textContent).toContain("10 vagas livres");
    expect(panel.textContent).toMatch(/Nota 100 → \d+/);
    expect(onSwap).not.toHaveBeenCalled();
  });

  it("leaves the reserved seats to the one notice of the screen", () => {
    const elsewhere = { ...a2, campus: "darcy-ribeiro" };
    render(
      <Backups
        {...props}
        request={{
          ...request,
          candidates: [
            { code: "A", credits: 4, sections: [a1, elsewhere] },
            request.candidates[1],
          ],
        }}
        onSwap={() => {}}
        onList={() => {}}
      />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Plano B para Cálculo" }),
    );
    const panel = screen.getByRole("dialog");
    expect(panel.textContent).toContain("Darcy Ribeiro");
    expect(panel.textContent).not.toContain("reservada");
  });

  it("offers no plan B for a pinned section, and still does for the others", () => {
    render(
      <Backups
        {...props}
        pinned={{ A: "01", B: "02" }}
        onSwap={() => {}}
        onList={() => {}}
      />,
    );
    expect(
      screen.queryByRole("button", { name: "Plano B para Cálculo" }),
    ).toBeNull();
    expect(screen.getByText("Fixada")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Plano B para Física" }),
    ).toBeTruthy();
  });

  it("swaps only after the student confirms", () => {
    const onSwap = vi.fn();
    render(<Backups {...props} onSwap={onSwap} onList={() => {}} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Plano B para Cálculo" }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Trocar para a turma 02" }),
    );
    expect(onSwap).toHaveBeenCalledWith([a2, b1]);
  });

  it("says there is no direct swap and leads to the list", () => {
    const onList = vi.fn();
    render(<Backups {...props} onSwap={() => {}} onList={onList} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Plano B para Física" }),
    );
    expect(screen.getByRole("dialog").textContent).toContain(
      "Sem troca direta",
    );
    fireEvent.click(screen.getByRole("button", { name: "Ver outras grades" }));
    expect(onList).toHaveBeenCalled();
  });

  it("closes without changing anything", () => {
    const onSwap = vi.fn();
    render(<Backups {...props} onSwap={onSwap} onList={() => {}} />);
    fireEvent.click(
      screen.getByRole("button", { name: "Plano B para Cálculo" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(onSwap).not.toHaveBeenCalled();
  });
});
