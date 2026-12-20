// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { readReviews } from "../../../../src/adapters/unb/reviews";
import { SectionDetails } from "../../../../src/app/planner/section-details";
import type { Section } from "../../../../src/engine/section";

afterEach(cleanup);

const section = (campus: string): Section => ({
  course: "MAT0025",
  id: "01",
  campus,
  room: null,
  seats: { offered: 40, taken: 10 },
  professors: [],
  ...parseMeetingTimes("35M12"),
});
const show = (campus: string) =>
  render(
    <SectionDetails
      picks={[section(campus)]}
      names={new Map([["MAT0025", "Cálculo 1"]])}
      reviews={readReviews([])}
      pinned={{}}
      onPin={() => undefined}
    />,
  );

describe("SectionDetails reviews", () => {
  const review = {
    course: "MAT0025",
    professor: "ANA LIMA",
    count: 6,
    teaching: 0.9,
    recommend: 1,
    difficulty: 0.5,
  };
  const reviewed = (
    source: string,
    more: object = {},
    reviewsPublished = true,
  ) =>
    render(
      <SectionDetails
        picks={[{ ...section("gama"), professors: ["ANA LIMA"] }]}
        names={new Map([["MAT0025", "Cálculo 1"]])}
        reviews={readReviews([
          {
            schemaVersion: 1,
            source,
            collectedAt: "2026-12-20",
            reviews: [{ ...review, ...more }],
          },
        ])}
        reviewsPublished={reviewsPublished}
        pinned={{}}
        onPin={() => undefined}
      />,
    );

  it("says how old the newest opinion is, when the source tells it", () => {
    reviewed("spreadsheet", { latest: "2026-03" });
    expect(
      screen.getByText(
        "Planilha @UnBGeral: didática 4,5 de 5, 100% recomendam · 6 avaliações, a última de março de 2026",
      ),
    ).toBeTruthy();
  });
  it.each([undefined, "2026-13", "ontem"])(
    "says nothing about the date it does not know (%s)",
    (latest) => {
      reviewed("undb", { latest });
      expect(
        screen.getByText(
          "UnDb: didática 4,5 de 5, 100% recomendam · 6 avaliações",
        ),
      ).toBeTruthy();
    },
  );
  it("asks who took the course to review it, only where the ratings are shown", () => {
    reviewed("undb");
    expect(
      screen.getByRole("link", { name: "Avalie no UnDb" }).getAttribute("href"),
    ).toBe("https://undb.app.br");
    cleanup();
    reviewed("undb", {}, false);
    expect(screen.queryByRole("link", { name: "Avalie no UnDb" })).toBeNull();
  });
});

describe("SectionDetails seats", () => {
  it("warns that seats may be reserved when the section is outside Gama", () => {
    for (const campus of ["darcy-ribeiro", "unknown"]) {
      show(campus);
      expect(screen.getByText(/30 de 40 vagas livres/).textContent).toContain(
        "Pode haver vagas reservadas: confira no SIGAA",
      );
      cleanup();
    }
  });
  it("does not warn at Gama", () => {
    show("gama");
    expect(screen.queryByText(/vagas reservadas/)).toBeNull();
  });
});
