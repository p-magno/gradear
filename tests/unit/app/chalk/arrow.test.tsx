// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { type ComponentProps, useRef } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChalkArrow } from "../../../../src/app/chalk/arrow";
import { markUsed } from "../../../../src/app/chalk/hints";
import {
  HEAR_THE_SCHEDULE,
  TOUCH_THE_ARM,
} from "../../../../src/app/chalk/phrases";
import { setTour } from "../../../../src/app/tour/state";

/** The browser tells the size of an element; here the test does. */
const sizes = new Map<Element, () => void>();
class FakeResizeObserver {
  own: Element[] = [];
  constructor(readonly tell: () => void) {}
  observe(element: Element) {
    this.own.push(element);
    sizes.set(element, this.tell);
  }
  disconnect() {
    this.own.forEach((element) => sizes.delete(element));
  }
}
const resize = () => act(() => [...sizes.values()].forEach((tell) => tell()));

beforeEach(() => localStorage.clear());
afterEach(() => {
  cleanup();
  act(() => setTour(null));
  sizes.clear();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function Hint({
  hint,
  phrase = HEAR_THE_SCHEDULE,
  direction = "up",
}: Partial<ComponentProps<typeof ChalkArrow>> & { hint: string }) {
  const target = useRef<HTMLButtonElement>(null);
  return (
    <div data-testid={`around-${hint}`}>
      <button ref={target} type="button">
        {hint}
      </button>
      <ChalkArrow
        phrase={phrase}
        target={target}
        hint={hint}
        direction={direction}
      />
    </div>
  );
}
const arrows = () => screen.queryAllByTestId("chalk-arrow");
const seen = () =>
  arrows().filter(({ className }) => !className.includes("invisible"));
/** What each arrow on the screen points to. */
const pointed = () =>
  seen().map(
    (arrow) => arrow.closest("div")?.querySelector("button")?.textContent,
  );

describe("a chalk arrow", () => {
  it("is a drawing that a screen reader skips, with nothing to press", () => {
    render(<Hint hint="disc" />);
    const [arrow] = arrows();
    expect(arrow.closest("[aria-hidden=true]")?.className).toContain(
      "pointer-events-none",
    );
    expect(arrow.textContent).toBe("");
    expect(arrow.innerHTML).toContain(HEAR_THE_SCHEDULE.outline);
    expect(arrow.innerHTML).not.toContain(TOUCH_THE_ARM.outline);
  });

  it("goes away once what it points to was used, and stays away on another visit", () => {
    render(<Hint hint="disc" />);
    expect(seen()).toHaveLength(1);
    act(() => markUsed("disc"));
    expect(seen()).toHaveLength(0);
    // Its place stays, so that nothing jumps under the pointer.
    expect(arrows()).toHaveLength(1);
    cleanup();
    render(<Hint hint="disc" />);
    expect(arrows()).toHaveLength(0);
  });

  it("remembers each one apart, and only on the device", () => {
    markUsed("disc");
    render(<Hint hint="arm" />);
    expect(seen()).toHaveLength(1);
    expect({ ...localStorage }).toEqual({ "gradear.hint.disc": "used" });
  });

  it("goes away in the other tabs too", () => {
    render(<Hint hint="disc" />);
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
    render(<Hint hint="blocked" />);
    expect(seen()).toHaveLength(1);
    act(() => markUsed("blocked"));
    expect(seen()).toHaveLength(0);
    cleanup();
    render(<Hint hint="blocked" />);
    expect(arrows()).toHaveLength(0);
  });

  it("points its tip to the middle of the element, and follows it", () => {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    let middle = 300;
    vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([
      new DOMRect(),
    ] as unknown as DOMRectList);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(
      function (this: Element) {
        return this.tagName === "BUTTON"
          ? new DOMRect(middle - 20, 0, 40, 40)
          : new DOMRect(0, 0, 400, 50);
      },
    );
    render(<Hint hint="disc" direction="down" phrase={TOUCH_THE_ARM} />);
    // The drawing ends at the right edge, 400, and its tip is 15 px before it.
    expect(arrows()[0].style.translate).toBe("-85px");
    middle = 200;
    resize();
    expect(arrows()[0].style.translate).toBe("-185px");
  });
});

describe("two chalk arrows", () => {
  it("are never on the screen together: the next one waits for its turn", () => {
    const { rerender } = render(
      <>
        <Hint key="disc" hint="disc" />
        <Hint key="arm" hint="arm" />
      </>,
    );
    expect(pointed()).toEqual(["disc"]);
    act(() => markUsed("disc"));
    expect(pointed()).toEqual(["arm"]);
    // Another screen, without the one that has the turn.
    rerender(<Hint key="calendar" hint="calendar" />);
    expect(pointed()).toEqual(["calendar"]);
  });

  it("pass the turn on when the first one leaves the screen, used or not", () => {
    const { rerender } = render(
      <>
        <Hint key="disc" hint="disc" />
        <Hint key="arm" hint="arm" />
      </>,
    );
    rerender(
      <>
        <Hint key="arm" hint="arm" />
      </>,
    );
    expect(pointed()).toEqual(["arm"]);
  });

  it("are one also when both point to the same thing", () => {
    render(
      <>
        <Hint hint="disc" />
        <Hint hint="disc" />
      </>,
    );
    expect(seen()).toHaveLength(1);
  });

  /** Panels that stay in the page, hidden, while another one is on the screen. */
  function hidePanels() {
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    vi.spyOn(Element.prototype, "getClientRects").mockImplementation(function (
      this: Element,
    ) {
      const rects = this.closest("[hidden]") ? [] : [new DOMRect()];
      return rects as unknown as DOMRectList;
    });
  }
  const site = (panel: string) => (
    <>
      <div hidden={panel !== "week"}>
        <Hint hint="calendar" />
      </div>
      <div hidden={panel !== "ready"}>
        <Hint hint="disc" />
      </div>
    </>
  );

  it("do not count the one in a hidden panel, until it comes to the screen", () => {
    hidePanels();
    const { rerender } = render(site("ready"));
    expect(pointed()).toEqual(["disc"]);
    rerender(site("week"));
    resize();
    expect(pointed()).toEqual(["calendar"]);
    rerender(site("neither"));
    resize();
    expect(pointed()).toEqual([]);
  });

  it("leave nothing behind in a panel that was left, used or not", () => {
    hidePanels();
    const { rerender } = render(site("week"));
    expect(arrows()).toHaveLength(1);
    rerender(site("ready"));
    resize();
    expect(pointed()).toEqual(["disc"]);
    expect(arrows()).toHaveLength(1);
    // Used there, it keeps its place only while the student is there.
    act(() => markUsed("disc"));
    expect(arrows()).toHaveLength(1);
    rerender(site("week"));
    resize();
    expect(pointed()).toEqual(["calendar"]);
    rerender(site("ready"));
    resize();
    expect(arrows()).toHaveLength(0);
  });

  it("keep quiet during the tour", () => {
    act(() => setTour({ step: 0, before: null, lent: "" }));
    render(<Hint hint="disc" />);
    expect(seen()).toHaveLength(0);
    act(() => setTour(null));
    expect(seen()).toHaveLength(1);
  });

  it("are not in the page made on the server, which does not know what was used", () => {
    expect(renderToString(<Hint hint="disc" />)).not.toContain("<span");
  });
});
