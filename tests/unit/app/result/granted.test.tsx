// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { Granted } from "../../../../src/app/result/granted";
import type { Section } from "../../../../src/engine/section";

afterEach(cleanup);

const section = (course: string, id: string): Section => ({
  course,
  id,
  campus: "gama",
  room: null,
  seats: null,
  professors: [],
  ...parseMeetingTimes("24M12"),
});
const names = new Map([["A", "Cálculo"]]);
const box = (name: RegExp) =>
  screen.getByRole<HTMLInputElement>("checkbox", { name });

describe("Granted", () => {
  it("gives back only the marked courses", () => {
    const onKeep = vi.fn();
    render(
      <Granted
        picks={[section("A", "01"), section("B", "02")]}
        names={names}
        pinned={{}}
        onKeep={onKeep}
      />,
    );
    const button = screen.getByRole<HTMLButtonElement>("button", {
      name: "Montar o resto da grade",
    });
    expect(button.disabled).toBe(true);
    fireEvent.click(box(/B Turma 02/));
    fireEvent.click(box(/Cálculo/));
    fireEvent.click(box(/B Turma 02/));
    fireEvent.click(button);
    expect(onKeep).toHaveBeenCalledWith(new Set(["A"]));
  });
  it("starts from the sections already pinned, and not from another one of the course", () => {
    render(
      <Granted
        picks={[section("A", "01"), section("B", "02")]}
        names={names}
        pinned={{ A: "01", B: "09" }}
        onKeep={vi.fn()}
      />,
    );
    expect(box(/Cálculo/).checked).toBe(true);
    expect(box(/B Turma/).checked).toBe(false);
  });
});
