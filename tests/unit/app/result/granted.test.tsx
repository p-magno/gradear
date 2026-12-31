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

describe("the celebration of everything granted", () => {
  const TWO = [section("A", "01"), section("B", "02")];
  /** One text for who sees it, another for who hears it. */
  const CHEERS =
    '<span aria-hidden="true">PEGOU TUDO!</span><span class="sr-only">Pegou tudo!</span>';
  const status = () => screen.getByRole("status");
  const open = (
    picks: readonly Section[],
    pinned: Readonly<Record<string, string>> = {},
  ) =>
    render(
      <Granted picks={picks} names={names} pinned={pinned} onKeep={vi.fn()} />,
    );

  it("comes when the last one is marked, in a status that was already there", () => {
    open(TWO);
    const before = status();
    expect(before.childNodes).toHaveLength(0);
    fireEvent.click(box(/Cálculo/));
    expect(before.childNodes).toHaveLength(0);
    const last = box(/B Turma 02/);
    last.focus();
    fireEvent.click(last);
    expect(status()).toBe(before);
    expect(before.children).toHaveLength(1);
    expect(before.children[0].innerHTML).toBe(CHEERS);
    expect(before.children[0].className).toContain(
      "motion-safe:animate-[arrive_",
    );
    expect(document.activeElement).toBe(last);
  });

  it("leaves when one is unmarked, and comes back when it is marked again", () => {
    open(TWO, { A: "01" });
    fireEvent.click(box(/B Turma 02/));
    expect(status().textContent).toContain("Pegou tudo!");
    fireEvent.click(box(/Cálculo/));
    expect(status().childNodes).toHaveLength(0);
    fireEvent.click(box(/Cálculo/));
    expect(status().textContent).toContain("Pegou tudo!");
  });

  it("does not come for who opens the screen with everything marked", () => {
    open(TWO, { A: "01", B: "02" });
    expect(status().childNodes).toHaveLength(0);
    fireEvent.click(box(/Cálculo/));
    expect(status().childNodes).toHaveLength(0);
  });

  it("comes for a schedule of one section, and never for an empty one", () => {
    open([section("A", "01")]);
    fireEvent.click(box(/Cálculo/));
    expect(status().textContent).toContain("Pegou tudo!");
    cleanup();
    open([]);
    expect(status().childNodes).toHaveLength(0);
  });
});
