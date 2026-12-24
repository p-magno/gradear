// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it } from "vitest";
import { toTop } from "../../../../src/app/planner/to-top";
import { useChoices } from "../../../../src/app/planner/use-choices";

afterEach(() => {
  cleanup();
  localStorage.clear();
  document.body.innerHTML = "";
  window.history.replaceState(null, "", "/");
});

describe("the choices in the address", () => {
  it("follows an address changed outside the screen", async () => {
    const { result } = renderHook(() => useChoices());
    act(() => {
      window.location.hash = "#s=comparar";
    });
    await waitFor(() => expect(result.current[0].panel).toBe("compare"));
  });
  it("keeps the query of the page when a choice is written", () => {
    window.history.replaceState(null, "", "/?from=friend");
    const { result } = renderHook(() => useChoices());
    act(() => result.current[1]({ panel: "week" }));
    expect(window.location.search).toBe("?from=friend");
    expect(window.location.hash).toBe("#s=semana");
  });
  it("chooses nothing in the page the server draws", () => {
    window.history.replaceState(null, "", "/#s=semana");
    const Panel = () =>
      createElement("p", null, `panel:${String(useChoices()[0].panel)}`);
    expect(renderToString(createElement(Panel))).toContain("panel:null");
  });
});

describe("back to the top", () => {
  it("scrolls up both the page and the content area of the window", () => {
    document.body.innerHTML = '<div class="content"></div>';
    const content = document.querySelector(".content")!;
    document.documentElement.scrollTop = 40;
    content.scrollTop = 90;
    toTop();
    expect(document.documentElement.scrollTop).toBe(0);
    expect(content.scrollTop).toBe(0);
  });
  it("works on a layout without a content area", () => {
    document.documentElement.scrollTop = 40;
    toTop();
    expect(document.documentElement.scrollTop).toBe(0);
  });
});
