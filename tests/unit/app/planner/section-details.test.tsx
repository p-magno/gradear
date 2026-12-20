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
