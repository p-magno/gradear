// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { Week } from "../../../../src/app/planner/week";
import { EMPTY_WEEK } from "../../../../src/engine/week-mask";
import type { Section } from "../../../../src/engine/section";

afterEach(cleanup);

const section = (
  course: string,
  times: string,
  more: Partial<Section> = {},
): Section => ({
  course,
  id: "01",
  campus: "gama",
  room: "S1",
  seats: null,
  professors: ["LIA NOGUEIRA"],
  ...parseMeetingTimes(times),
  ...more,
});
const names = new Map([
  ["ED1", "Estruturas de Dados 1"],
  ["IA", "Introdução à IA"],
  ["MAT0026", "Cálculo"],
  ["FGA0026", "Programação"],
]);
const picks = [
  section("ED1", "35T23"),
  section("IA", "7M12", { campus: "darcy-ribeiro", room: null }),
];
const show = (sections = picks, onAvoid = vi.fn(), avoid = EMPTY_WEEK) =>
  render(
    <Week picks={sections} names={names} avoid={avoid} onAvoid={onAvoid} />,
  );

describe("Week", () => {
  it("draws one block for each class, with its place and hours", () => {
    show();
    const blocks = screen.getAllByTestId("class");
    expect(blocks.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Estruturas de Dados 1, Terça 14:00–15:50, Gama, sala S1",
      "Estruturas de Dados 1, Quinta 14:00–15:50, Gama, sala S1",
      "Introdução à IA, Sábado 08:00–09:50, Darcy Ribeiro",
    ]);
  });
  it("writes the short name and the section on each block, whatever the width", () => {
    render(
      <Week
        picks={[section("MAT0026", "2M1"), section("FGA0026", "3M1")]}
        names={names}
        looks={
          new Map([
            ["MAT0026", { short: "Cálc.", color: 1 }],
            ["FGA0026", { short: "Prog.", color: 2 }],
          ])
        }
        avoid={EMPTY_WEEK}
        onAvoid={vi.fn()}
      />,
    );
    const blocks = screen.getAllByTestId("class");
    expect(blocks[0].textContent).toBe("Cálc.");
    expect(blocks[1].textContent).toBe("Prog.");
  });
  it("shows the same classes as a table, day by day", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Tabela" }));
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows.slice(1).map((r) => r.textContent)).toEqual([
      "Terça14:00–15:50Estruturas de Dados 1turma 01Gama, sala S1Lia Nogueira",
      "Quinta14:00–15:50Estruturas de Dados 1turma 01Gama, sala S1Lia Nogueira",
      "Sábado08:00–09:50Introdução à IAturma 01Darcy RibeiroLia Nogueira",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Calendário" }));
    expect(screen.queryByRole("table")).toBeNull();
  });
  it("hides the evening when there is no evening class", () => {
    show();
    expect(screen.queryByText("19:00")).toBeNull();
    cleanup();
    show([section("ED1", "2N12")]);
    expect(screen.getByText("19:00")).toBeTruthy();
  });
  it("marks and unmarks a free slot the student would rather avoid", () => {
    const onAvoid = vi.fn();
    show(picks, onAvoid);
    fireEvent.click(
      screen.getByRole("button", { name: "Evitar Segunda 08:00" }),
    );
    expect(onAvoid).toHaveBeenLastCalledWith([1, 0, 0, 0, 0, 0]);
    cleanup();
    show(picks, onAvoid, [1, 0, 0, 0, 0, 0]);
    const slot = screen.getByRole("button", { name: "Evitar Segunda 08:00" });
    expect(slot.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(slot);
    expect(onAvoid).toHaveBeenLastCalledWith([0, 0, 0, 0, 0, 0]);
  });
});
