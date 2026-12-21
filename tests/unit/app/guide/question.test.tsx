// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Question } from "../../../../src/app/guide/question";

vi.mock("../../../../src/app/planner/workspace", () => ({
  useWorkspace: () => ({ title: { current: null } }),
}));

afterEach(cleanup);

describe("Question", () => {
  it.each([true, false])(
    "names the list of score-keeping filters for screen readers (first=%s)",
    (first) => {
      render(
        <Question
          first={first}
          want={[]}
          avoid={[]}
          tally={null}
          complete
          onToggle={() => undefined}
          onBack={() => undefined}
          onNext={() => undefined}
          onList={() => undefined}
        />,
      );
      const list = screen.getByRole("list", {
        name: "Filtros que mantêm os pesos da nota",
      });
      expect(within(list).getAllByRole("button").length).toBeGreaterThan(0);
    },
  );
});
