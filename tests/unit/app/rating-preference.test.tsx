// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { RatingPreference } from "../../../src/app/ratings/rating-preference";

const workspace = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}));
vi.mock("../../../src/app/planner/workspace", () => ({
  useWorkspace: () => workspace.current,
}));

afterEach(cleanup);

const section = (id: string, professor: string) => ({
  course: "A",
  id,
  campus: "gama",
  room: null,
  seats: null,
  professors: [professor],
  ...parseMeetingTimes("24M12"),
});

function setup(prefer: Record<string, number> = {}, published = true) {
  const choose = vi.fn();
  workspace.current = {
    request: {
      candidates: [
        { code: "A", sections: [section("01", "ANA"), section("02", "BIA")] },
      ],
    },
    choices: { prefer },
    choose,
    names: new Map([["A", "Cálculo"]]),
    reviews: { ratings: new Map([["ANA", { value: 0.9, reviews: 6 }]]) },
    reviewsPublished: published,
  };
  return choose;
}

describe("RatingPreference", () => {
  it("says how many have a rating, with the reviews, and is reversible", () => {
    const choose = setup();
    const changed = vi.fn();
    render(<RatingPreference onChange={changed} />);
    expect(screen.getByText("1 de 2 docentes têm nota")).toBeTruthy();
    expect(screen.getByText(/Ana: nota 90% \(6 avaliações\)/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Cálculo"), {
      target: { value: "80" },
    });
    expect(choose).toHaveBeenCalledWith({ prefer: { A: 80 } });
    expect(changed).toHaveBeenCalled();
  });

  it("says how many sections come first, and takes the choice back", () => {
    const choose = setup({ A: 80 });
    render(<RatingPreference />);
    expect(screen.getByRole("status").textContent).toBe(
      "1 de 2 turmas atendem e vem primeiro.",
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Tirar todas as prioridades" }),
    );
    expect(choose).toHaveBeenCalledWith({ prefer: {} });
  });

  it("stays off while the ratings are kept off the site", () => {
    setup({}, false);
    const { container } = render(<RatingPreference />);
    expect(container.textContent).toBe("");
  });
});
