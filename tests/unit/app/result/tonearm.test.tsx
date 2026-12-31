// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { armAngle } from "../../../../src/app/result/geometry";
import { Record } from "../../../../src/app/result/record";
import {
  DAY_LENGTH,
  SIGNATURE_LENGTH,
} from "../../../../src/app/sound/week-music";
import type { Section } from "../../../../src/engine/section";
import type { ScorePart } from "../../../../src/scoring/score";

beforeEach(() => {
  localStorage.clear();
  // In silence the week goes by with no recording to wait for.
  localStorage.setItem("gradear.sound", "off");
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

const section = (times: string): Section => ({
  course: "TST0001",
  id: "01",
  campus: "gama",
  room: null,
  seats: null,
  professors: [],
  ...parseMeetingTimes(times),
});
const part = (label: string, points: number, max: number) =>
  ({
    id: label,
    label,
    value: points / max,
    points,
    max,
    explanation: `Explica ${label}.`,
  }) as unknown as ScorePart;
const parts = [part("Sem sábado", 30, 40), part("Dias livres", 5, 20)];

const show = (arrow = false) =>
  render(
    <Record picks={[section("2M12")]} parts={parts} score={50} arrow={arrow} />,
  );
const button = (name: string) => screen.getByRole("button", { name });
const rotation = () =>
  parseFloat(screen.getByTestId("tonearm").style.rotate).toFixed(2);
const at = (day: number | null) => armAngle(day).toFixed(2);
const wait = (seconds: number) =>
  act(() => vi.advanceTimersByTime(seconds * 1000));
const hint = () => screen.queryByTestId("chalk-arrow");

describe("the arm of the record", () => {
  it("plays, pauses and goes on like the button, and its name says what it does", () => {
    show();
    fireEvent.click(button("Braço do disco: tocar"));
    expect(button("Pausar")).toBeTruthy();
    wait(DAY_LENGTH);
    fireEvent.click(button("Braço do disco: pausar"));
    expect(button("Continuar")).toBeTruthy();
    wait(DAY_LENGTH * 2);
    expect(rotation()).toBe(at(1));
    fireEvent.click(button("Braço do disco: continuar"));
    expect(button("Pausar")).toBeTruthy();
    wait(DAY_LENGTH);
    expect(rotation()).toBe(at(2));
  });

  it("goes in a little each day and comes back to rest at the end", () => {
    show();
    expect(rotation()).toBe(at(null));
    fireEvent.click(button("Tocar a grade"));
    for (let day = 0; day < 6; day++) {
      expect(rotation()).toBe(at(day));
      if (day < 5) wait(DAY_LENGTH);
    }
    wait(DAY_LENGTH + SIGNATURE_LENGTH);
    expect(rotation()).toBe(at(null));
    expect(button("Braço do disco: tocar")).toBeTruthy();
  });

  it("lands on the edge when the record is turned by hand, and rests after a week", () => {
    show();
    fireEvent.change(screen.getByRole("slider"), { target: { value: "12" } });
    expect(rotation()).toBe(at(0));
    // Nothing plays: the button still offers the whole week.
    fireEvent.click(button("Tocar a grade"));
    wait(DAY_LENGTH);
    fireEvent.change(screen.getByRole("slider"), { target: { value: "24" } });
    expect(rotation()).toBe(at(1));
    for (let day = 1; day < 5; day++) wait(DAY_LENGTH);
    wait(DAY_LENGTH + SIGNATURE_LENGTH);
    expect(rotation()).toBe(at(null));
  });

  it("goes back to rest with another schedule, and not when the search makes the same one again", () => {
    const view = (id: string) => (
      <Record picks={[{ ...section("2M12"), id }]} parts={parts} score={50} />
    );
    const { rerender } = render(view("01"));
    fireEvent.change(screen.getByRole("slider"), { target: { value: "12" } });
    rerender(view("01"));
    expect(rotation()).toBe(at(0));
    rerender(view("02"));
    expect(rotation()).toBe(at(null));
    // It stays at rest on the way back, and lands again with the next turn.
    rerender(view("01"));
    expect(rotation()).toBe(at(null));
    fireEvent.change(screen.getByRole("slider"), { target: { value: "24" } });
    expect(rotation()).toBe(at(0));
  });

  it("does not turn the record when it is pressed or dragged", () => {
    show();
    const disc = screen.getByTestId("disc");
    disc.getBoundingClientRect = () => new DOMRect(0, 0, 200, 200);
    const arm = button("Braço do disco: tocar");
    fireEvent.pointerDown(arm, { isPrimary: true, clientX: 200, clientY: 100 });
    fireEvent.pointerMove(disc, { clientX: 100, clientY: 200 });
    expect(screen.getByRole<HTMLInputElement>("slider").value).toBe("0");
  });

  it("is the only needle, and the text says where it is", () => {
    show();
    expect(
      screen.getByText(/passa pela agulha, na ponta do braço, tem um toque/),
    ).toBeTruthy();
  });
});

describe("the arrow to the arm", () => {
  it("is drawn only where it is asked for", () => {
    show();
    expect(hint()).toBeNull();
    cleanup();
    show(true);
    expect(hint()?.className).not.toContain("invisible");
  });

  it("goes away for good once the arm is used, and keeps its place until then", () => {
    show(true);
    fireEvent.click(button("Braço do disco: tocar"));
    // The record would jump under the pointer without it.
    expect(hint()?.className).toContain("invisible");
    cleanup();
    show(true);
    expect(hint()).toBeNull();
  });

  it("stays while only the button is used, as it points to the arm", () => {
    show(true);
    fireEvent.click(button("Tocar a grade"));
    expect(hint()?.className).not.toContain("invisible");
  });

  it("does not come back for who used the arm on another screen", () => {
    show();
    fireEvent.click(button("Braço do disco: tocar"));
    cleanup();
    show(true);
    expect(hint()).toBeNull();
  });
});
