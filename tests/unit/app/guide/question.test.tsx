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
    "says once that the schedules are being counted, and still names each option (first=%s)",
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
      const waits = screen.getAllByText("Embaralhando as grades…");
      const options = screen.getAllByRole("button", { pressed: false });
      expect(waits).toHaveLength(options.length);
      for (const wait of waits) {
        expect(wait.closest("[aria-hidden=true]")).not.toBeNull();
      }
      expect(screen.getAllByRole("status")).toHaveLength(1);
      expect(screen.getByRole("status").textContent).toBe("Contando…");
      for (const option of options) {
        const name = option.querySelector("strong")?.textContent ?? "";
        expect(name).not.toBe("");
        expect(
          screen.getByRole("button", {
            name: (heard) =>
              heard.startsWith(name) && !heard.includes("Embaralhando"),
          }),
        ).toBe(option);
      }
    },
  );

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
