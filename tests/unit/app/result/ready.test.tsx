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

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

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
    expect(screen.getByRole("heading", { name: "É esta" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Ver as grades" }));
    expect(go).toHaveBeenCalledWith("schedules");
  });

  const pressed = (name: string) =>
    screen.getByRole("button", { name }).getAttribute("aria-pressed");

  it("opens on the record, with the week one touch away", () => {
    setup({ picks: [pick], score: 80, parts: [part] });
    render(<Ready />);
    expect(pressed("Disco")).toBe("true");
    expect(screen.getByText("de 100")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Semana" }));
    expect(pressed("Semana")).toBe("true");
    expect(screen.queryByText("de 100")).toBeNull();
  });

  it("opens on the view the student picked last", () => {
    setup({ picks: [pick], score: 80, parts: [part] });
    render(<Ready />);
    fireEvent.click(screen.getByRole("button", { name: "Semana" }));
    cleanup();
    render(<Ready />);
    expect(pressed("Semana")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Disco" }));
    cleanup();
    render(<Ready />);
    expect(pressed("Disco")).toBe("true");
  });

  it("ignores a saved view it does not know", () => {
    localStorage.setItem("gradear.view", "cassette");
    setup({ picks: [pick], score: 80, parts: [part] });
    render(<Ready />);
    expect(pressed("Disco")).toBe("true");
  });

  it("opens on the week when there is no groove to show", () => {
    setup({ picks: [pick], score: 0, parts: [] });
    render(<Ready />);
    expect(pressed("Semana")).toBe("true");
  });

  it("opens on the week without a groove even when the record was picked before", () => {
    localStorage.setItem("gradear.view", "record");
    setup({ picks: [pick], score: 0, parts: [] });
    render(<Ready />);
    expect(pressed("Semana")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Disco" }));
    expect(screen.getByText(/Ative um critério/)).toBeTruthy();
  });

  it("still switches when the browser refuses to save", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    setup({ picks: [pick], score: 80, parts: [part] });
    render(<Ready />);
    expect(pressed("Disco")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Semana" }));
    expect(pressed("Semana")).toBe("true");
  });

  it("brings the SIGAA codes", () => {
    setup({ picks: [pick], score: 80, parts: [] });
    render(<Ready />);
    expect(
      screen.getByRole("heading", { name: "Códigos do SIGAA" }),
    ).toBeTruthy();
    expect(screen.getByText(/A · Turma 01/)).toBeTruthy();
  });
});
