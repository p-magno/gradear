// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { Ready } from "../../../../src/app/result/ready";
import { EMPTY_WEEK } from "../../../../src/engine/week-mask";
import type { Section } from "../../../../src/engine/section";

const workspace = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}));
vi.mock("../../../../src/app/planner/workspace", () => ({
  useWorkspace: () => workspace.current,
}));

afterEach(cleanup);

const pick: Section = {
  course: "A",
  id: "01",
  campus: "gama",
  room: "S1",
  seats: null,
  professors: [],
  ...parseMeetingTimes("24M12"),
};
const part = {
  id: "a",
  label: "Sem sábado",
  value: 1,
  points: 10,
  max: 10,
  explanation: "x",
};
function setup(open: unknown) {
  const go = vi.fn();
  const choose = vi.fn();
  workspace.current = {
    open,
    rank: 1,
    go,
    choose,
    title: { current: null },
    names: new Map([["A", "Cálculo"]]),
    request: null,
    offering: { term: "2027.1" },
    choices: {
      avoid: EMPTY_WEEK,
      campuses: ["gama"],
      selected: null,
      pinned: {},
      professors: {},
    },
    schedules: [],
  };
  return { go, choose };
}

describe("Ready", () => {
  it("shows the calendar and the way back when no schedule is open", () => {
    const { go } = setup(undefined);
    render(<Ready />);
    expect(
      screen.getByRole("heading", { name: "Grade escolhida" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ver as grades" }));
    expect(go).toHaveBeenCalledWith("schedules");
  });

  it("switches between week and record", () => {
    setup({ picks: [pick], score: 80, parts: [part] });
    render(<Ready />);
    expect(
      screen
        .getByRole("button", { name: "Semana" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Disco" }));
    expect(
      screen
        .getByRole("button", { name: "Disco" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    expect(screen.getByText("de 100")).toBeTruthy();
  });

  it("brings the SIGAA codes", () => {
    setup({ picks: [pick], score: 80, parts: [] });
    render(<Ready />);
    expect(
      screen.getByRole("heading", { name: "Códigos do SIGAA" }),
    ).toBeTruthy();
    expect(screen.getByText(/A · Turma 01/)).toBeTruthy();
  });

  it("moves the title in only when it celebrates, and never for who asks for less motion", () => {
    setup({ picks: [pick], score: 80, parts: [] });
    render(<Ready />);
    const still = screen.getByRole("heading", { name: "Grade escolhida" });
    expect(still.className).not.toContain("animate");
    cleanup();
    workspace.current.justChosen = true;
    render(<Ready />);
    const title = screen.getByRole("heading", { name: "Achou!" });
    expect(title.textContent).toContain("ACHOOU!");
    expect(title.className).toContain("motion-safe:animate-[arrive_");
  });
});
