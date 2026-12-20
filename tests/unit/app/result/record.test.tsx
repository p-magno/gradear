// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { grooveRings } from "../../../../src/app/result/geometry";
import { Record } from "../../../../src/app/result/record";
import type { Section } from "../../../../src/engine/section";
import type { ScorePart } from "../../../../src/scoring/score";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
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
const part = (id: string, label: string, points: number, max: number) =>
  ({
    id,
    label,
    value: points / max,
    points,
    max,
    explanation: `Explica ${label}.`,
  }) as unknown as ScorePart;
const parts = [
  part("a", "Sem sábado", 30, 40),
  part("b", "Dias livres", 5, 20),
];

describe("Record", () => {
  it("writes the score on the label", () => {
    render(<Record picks={[section("2M12")]} parts={parts} score={72.6} />);
    expect(screen.getByText("73")).toBeTruthy();
    expect(screen.getByText("de 100")).toBeTruthy();
  });

  it("lists every groove with its points, so the list says what the drawing says", () => {
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    const list = screen.getByRole("list", { name: "Critérios da nota" });
    expect(list.textContent).toContain("Sem sábado");
    expect(list.textContent).toContain("30 / 40");
    expect(list.textContent).toContain("5 / 20");
  });

  it("explains a criterion when its groove or its line is touched", () => {
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    fireEvent.click(
      screen.getByRole("button", { name: /Dias livres.*5 de 20/ }),
    );
    expect(screen.getByRole("status").textContent).toContain(
      "Explica Dias livres.",
    );
    fireEvent.keyDown(
      screen.getByRole("button", { name: /Sem sábado · 30 de 40/ }),
      {
        key: "Enter",
      },
    );
    expect(screen.getByRole("status").textContent).toContain(
      "Explica Sem sábado.",
    );
  });

  it("says so when no criterion is active", () => {
    render(<Record picks={[section("2M12")]} parts={[]} score={0} />);
    expect(screen.getByText(/Ative um critério/)).toBeTruthy();
  });

  it("names the free days and the hours of the others, in words", () => {
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    const week = screen.getByRole("list", { name: "Onda da semana" });
    expect(week.textContent).toContain("Segunda");
    expect(week.textContent).toContain("08:00–09:50");
    expect(week.textContent).toContain("Terça");
    expect(week.textContent).toContain("Livre");
  });

  it("stands still with reduced motion", () => {
    const animate = vi.fn();
    HTMLElement.prototype.animate = animate;
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    expect(animate).not.toHaveBeenCalled();
  });

  it("turns a little when motion is welcome", () => {
    const animate = vi.fn();
    HTMLElement.prototype.animate = animate;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    expect(animate).toHaveBeenCalledTimes(1);
  });
  it("keeps twelve grooves out of the label", () => {
    const rings = grooveRings(
      Array.from({ length: 12 }, () => ({ max: 8, points: 4 })),
    );
    expect(rings.at(0)?.radius).toBe(180);
    expect(
      Math.min(...rings.map(({ radius }) => radius)),
    ).toBeGreaterThanOrEqual(92);
  });

  it("reads every class of a day aloud, not only its first and last hour", () => {
    render(
      <Record
        picks={[section("2M12"), { ...section("2T23"), id: "02" }]}
        parts={parts}
        score={50}
      />,
    );
    expect(
      screen.getByText("Aulas de 08:00 a 09:50 e 14:00 a 15:50"),
    ).toBeTruthy();
  });
});
