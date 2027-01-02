// @vitest-environment jsdom
import { render, screen, cleanup } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { Funnel } from "../../../../src/app/guide/funnel";
afterEach(cleanup);
it("does not claim zero for an incomplete search, but keeps positive and complete counts", () => {
  const { rerender } = render(
    <Funnel
      counts={[9, 0, 2, 0, null]}
      stage={3}
      total={9}
      deck={false}
      complete={false}
    />,
  );
  const items = screen.getAllByRole("listitem");
  expect(items.map((x) => x.querySelector("b")?.textContent)).toEqual([
    "+9",
    "–",
    "2",
    "–",
    "1",
  ]);
  rerender(
    <Funnel
      counts={[9, 0, 2, 0, null]}
      stage={3}
      total={9}
      deck={false}
      complete
    />,
  );
  expect(
    screen
      .getAllByRole("listitem")
      .map((x) => x.querySelector("b")?.textContent),
  ).toEqual(["9", "0", "2", "0", "1"]);
});
