// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { NamedNotice } from "../../../../src/app/professors/named-notice";

const KEY = "gradear.unnamed";
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const section = (course: string, id: string, ...professors: string[]) => ({
  course,
  id,
  campus: "gama",
  room: null,
  seats: null,
  professors,
  ...parseMeetingTimes("24M12"),
});
const names = new Map([
  ["A", "Cálculo 1"],
  ["B", "Física 1"],
]);
const show = (picks: ReturnType<typeof section>[], term = "2027.1") =>
  render(<NamedNotice picks={picks} names={names} term={term} />);

describe("a section that gets its professor later", () => {
  it("says who it is, the next time the schedule opens, until it is read", () => {
    show([section("A", "01"), section("B", "02", "BIA SOUZA")]);
    expect(screen.getByRole("status").textContent).toBe("");
    cleanup();
    show([section("A", "01", "ANA LIMA"), section("B", "02", "BIA SOUZA")]);
    expect(screen.getByRole("status").textContent).toContain(
      "Cálculo 1, turma 01, agora tem docente: Ana Lima.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Entendi" }));
    expect(document.activeElement).toBe(screen.getByRole("status"));
    expect(screen.getByRole("status").textContent).toBe("");
    cleanup();
    show([section("A", "01", "ANA LIMA")]);
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("keeps saying it until it is read, and only of the open schedule", () => {
    show([section("A", "01")]);
    cleanup();
    show([section("B", "02", "BIA SOUZA")]);
    expect(screen.getByRole("status").textContent).toBe("");
    cleanup();
    show([section("A", "01", "ANA LIMA", "BIA SOUZA")]);
    cleanup();
    show([section("A", "01", "ANA LIMA", "BIA SOUZA")]);
    expect(screen.getByRole("status").textContent).toContain(
      "Ana Lima e Bia Souza",
    );
  });

  it("forgets the sections of another term", () => {
    show([section("A", "01")]);
    cleanup();
    show([section("A", "01", "ANA LIMA")], "2027.2");
    expect(screen.getByRole("status").textContent).toBe("");
  });

  it("does without a storage that is odd or blocked", () => {
    for (const odd of ["{", "null", "3", '{"term":"2027.1","sections":4}']) {
      localStorage.setItem(KEY, odd);
      show([section("A", "01", "ANA LIMA")]);
      expect(screen.getByRole("status").textContent).toBe("");
      cleanup();
    }
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    show([section("A", "01")]);
    expect(screen.getByRole("status").textContent).toBe("");
  });
});
