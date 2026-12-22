// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { readReviews } from "../../../src/adapters/unb/reviews";
import { TeacherOpinions } from "../../../src/app/ratings/teacher-opinions";
import type { Section } from "../../../src/engine/section";

afterEach(cleanup);

const section = (course: string, professors: string[]): Section => ({
  course,
  id: "01",
  campus: "gama",
  room: null,
  seats: null,
  professors,
  ...parseMeetingTimes("35M12"),
});

const reviews = readReviews(
  [
    {
      schemaVersion: 1,
      source: "undb",
      collectedAt: "2026-12-20",
      reviews: [
        {
          course: "A",
          professor: "ANA LIMA",
          count: 6,
          teaching: 0.9,
          recommend: 0.9,
          difficulty: null,
        },
      ],
    },
  ],
  [
    {
      course: "A",
      professor: "ANA LIMA",
      aspect: "workload",
      stance: "neutral",
      text: "Há exercícios.",
      count: 2,
      latest: "2026-03",
    },
  ],
);

const show = (published = true) =>
  render(
    <TeacherOpinions
      picks={[section("A", ["ANA LIMA"]), section("B", ["BIA SOUZA"])]}
      names={new Map([["A", "Cálculo"]])}
      reviews={reviews}
      published={published}
    />,
  );

describe("TeacherOpinions", () => {
  it("says the rating with its reviews, and when there is none", () => {
    show();
    expect(
      screen.getByRole("button", { name: /Ana Lima.*90%.*6 avaliações/ }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: /Bia Souza.*sem avaliação/ }),
    ).toBeTruthy();
  });

  it("opens the sources and the sentences, with the AI notice", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: /Ana Lima/ }));
    const dialog = screen.getByRole("dialog", { name: "Cálculo" });
    expect(dialog.textContent).toContain("UnDb");
    expect(dialog.textContent).toContain("2 pessoas: Há exercícios.");
    expect(dialog.textContent).toContain("reescritas por IA");
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("stays off while the ratings are kept off the site", () => {
    show(false);
    expect(screen.queryByText("Opinião dos docentes")).toBeNull();
  });
});
