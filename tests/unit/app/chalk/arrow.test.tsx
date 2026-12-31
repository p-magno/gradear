// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChalkArrow } from "../../../../src/app/chalk/arrow";
import { markUsed } from "../../../../src/app/chalk/hints";
import { PHRASES } from "../../../../src/app/chalk/phrases";
import { setTour } from "../../../../src/app/tour/state";

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  act(() => setTour(null));
  vi.restoreAllMocks();
});

const toDisc = <ChalkArrow phrase="hear" direction="up" hint="disc" />;
const toArm = <ChalkArrow phrase="touch" direction="down" hint="arm" />;
const arrows = () => screen.queryAllByTestId("chalk-arrow");
const seen = () =>
  arrows().filter(({ className }) => !className.includes("invisible"));

describe("a chalk arrow", () => {
  it("is a drawing that a screen reader skips, with nothing to press", () => {
    render(toDisc);
    const [arrow] = arrows();
    expect(arrow.getAttribute("aria-hidden")).toBe("true");
    expect(arrow.className).toContain("pointer-events-none");
    expect(arrow.textContent).toBe("");
    expect(arrow.innerHTML).toContain(PHRASES.hear.outline);
    expect(arrow.innerHTML).not.toContain(PHRASES.touch.outline);
  });

  it("goes away once what it points to was used, and stays away on another visit", () => {
    render(toDisc);
    expect(seen()).toHaveLength(1);
    act(() => markUsed("disc"));
    expect(seen()).toHaveLength(0);
    cleanup();
    render(toDisc);
    expect(arrows()).toHaveLength(0);
  });

  it("remembers each one apart, and only on the device", () => {
    markUsed("disc");
    render(toArm);
    expect(seen()).toHaveLength(1);
    expect({ ...localStorage }).toEqual({ "gradear.hint.disc": "used" });
  });

  it("goes away in the other tabs too", () => {
    render(toDisc);
    act(() => {
      localStorage.setItem("gradear.hint.disc", "used");
      window.dispatchEvent(new StorageEvent("storage"));
    });
    expect(seen()).toHaveLength(0);
  });

  it("keeps the choice until the page closes when the storage is full or blocked", () => {
    const refuse = () => {
      throw new Error("blocked");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
    render(<ChalkArrow phrase="hear" direction="up" hint="blocked" />);
    expect(seen()).toHaveLength(1);
    act(() => markUsed("blocked"));
    expect(seen()).toHaveLength(0);
    cleanup();
    render(<ChalkArrow phrase="hear" direction="up" hint="blocked" />);
    expect(arrows()).toHaveLength(0);
  });

  it("never shows with another one on the screen", () => {
    const { rerender } = render(
      <>
        {toDisc}
        {toArm}
      </>,
    );
    expect(seen()).toHaveLength(1);
    expect(seen()[0].innerHTML).toContain(PHRASES.hear.outline);
    rerender(<>{toArm}</>);
    expect(seen()).toHaveLength(1);
    expect(seen()[0].innerHTML).toContain(PHRASES.touch.outline);
  });

  it("gives its turn to the next one when it is used", () => {
    render(
      <>
        {toDisc}
        {toArm}
      </>,
    );
    act(() => markUsed("disc"));
    expect(seen()).toHaveLength(1);
    expect(seen()[0].innerHTML).toContain(PHRASES.touch.outline);
  });

  it("keeps quiet during the tour", () => {
    act(() => setTour({ step: 0, before: null, lent: "" }));
    render(toDisc);
    expect(seen()).toHaveLength(0);
  });

  it("is not in the page made on the server, which does not know what was used", () => {
    expect(renderToString(toDisc)).toBe("");
  });
});
