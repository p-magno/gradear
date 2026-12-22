// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ATLAS, PAINTS, TILES } from "../../../../src/app/icons/atlas";
import {
  CourseIcon,
  artOf,
  hasIcon,
} from "../../../../src/app/icons/course-icon";

afterEach(cleanup);

describe("CourseIcon", () => {
  it("has one drawing for each of the 145 courses offered at Gama", () => {
    const codes = ATLAS.flatMap((drawing) => drawing.codes.split(" "));
    expect(ATLAS).toHaveLength(45);
    expect(codes).toHaveLength(145);
    expect(new Set(codes).size).toBe(145);
    expect(new Set(ATLAS.map(({ name }) => name)).size).toBe(45);
  });

  it.each(ATLAS)(
    "$name fits the tile and only uses known paints",
    (drawing) => {
      const rows = drawing.pixels.trim().split("\n");
      expect(rows.length).toBeLessThanOrEqual(14);
      for (const row of rows) {
        expect(row.length).toBeLessThanOrEqual(14);
        for (const paint of row.replaceAll(".", ""))
          expect(PAINTS[paint]).toBeTruthy();
      }
      expect(TILES[drawing.tile]).toBeTruthy();
    },
  );

  it("puts the outline around the shape and joins the runs", () => {
    const { paths, wide } = artOf("yy");
    expect(wide).toBe(false);
    expect(paths).toEqual([
      ["k", "M7 6h2v1H7ZM6 7h1v1H6ZM9 7h1v1H9ZM7 8h2v1H7Z"],
      ["y", "M7 7h2v1H7Z"],
    ]);
  });

  it("uses the colour of the course, or the one of its area", () => {
    const { container, rerender } = render(
      <CourseIcon code="FGA0146" color="red" />,
    );
    const tile = () => container.querySelector("svg")!.style.background;
    expect(tile()).toBe("red");
    rerender(<CourseIcon code="FGA0146" />);
    expect(tile()).not.toBe("red");
    expect(tile()).not.toBe("");
  });

  it("shows nothing for a course without a drawing", () => {
    const { container } = render(<CourseIcon code="LET0001" />);
    expect(container.innerHTML).toBe("");
    expect(hasIcon("LET0001")).toBe(false);
    expect(hasIcon("FCTE0005")).toBe(true);
  });
});
