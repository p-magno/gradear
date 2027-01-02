// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { DeckView } from "../../../../src/app/guide/deck";
import { type Deck, NO_DECK } from "../../../../src/app/guide/session";
import {
  type CriterionId,
  NO_CONTEXT,
} from "../../../../src/criteria/criteria";
import { plan } from "../../../../src/planner/plan";
import {
  type Tier,
  CRITERION_IDS,
  weightsFromPoints,
} from "../../../../src/scoring/weights";

vi.mock("../../../../src/app/planner/workspace", () => ({
  useWorkspace: () => ({ title: { current: null } }),
}));

/** Five invented weeks of one course each: enough to judge some and to reach the end. */
const { schedules: pool } = plan(
  {
    candidates: [
      {
        code: "ED1",
        credits: 4,
        sections: ["2M12", "3M12", "4M34", "5T23", "7M12"].map((times, i) => ({
          course: "ED1",
          id: `0${i + 1}`,
          campus: "gama",
          professors: [],
          room: null,
          seats: null,
          ...parseMeetingTimes(times),
        })),
      },
    ],
    credits: { min: 4, max: 24 },
    required: [],
    keep: 5,
    weights: weightsFromPoints({ noWeekend: 3, freeLunch: 1 }),
    context: NO_CONTEXT,
  },
  () => 0,
);
const TIERS = Object.fromEntries(
  CRITERION_IDS.map((id) => [id, "C"]),
) as Record<CriterionId, Tier>;

/** What the guided path does with the decisions, without the rest of the page. */
function Path({ from }: { from: Deck }) {
  const [deck, setDeck] = useState(from);
  const [dealing, setDealing] = useState(false);
  const [kept, setKept] = useState<readonly number[]>([]);
  const { index, history } = deck;
  const decide = (verdict: "keep" | "pass") =>
    setDeck({ index: index + 1, history: [...history, verdict] });
  return (
    <>
      <DeckView
        pool={pool}
        found={pool.length}
        state={deck}
        kept={kept.map((i) => pool[i])}
        short={new Map()}
        colorOf={() => "red"}
        switcher={null}
        opinions={() => null}
        told={() => 0}
        avoided={() => []}
        preference={null}
        busy={false}
        dealing={dealing ? "weights" : null}
        complete
        tiers={TIERS}
        context={NO_CONTEXT}
        onTiers={() => {
          setDealing(true);
          setDeck(NO_DECK);
        }}
        onKeep={() => {
          setKept([...kept.filter((i) => i !== index), index]);
          decide("keep");
        }}
        onPass={() => decide("pass")}
        onUndo={() => {
          setKept(kept.filter((i) => i !== index - 1));
          setDeck({ index: index - 1, history: history.slice(0, -1) });
        }}
        onRestart={() => setDeck(NO_DECK)}
        onShowKept={() => {}}
        onBack={() => {}}
        onFinish={() => {}}
        onList={() => {}}
      />
      <button type="button" onClick={() => setDealing(false)}>
        Baralho pronto
      </button>
    </>
  );
}

const openDeck = (from: Deck = NO_DECK) => render(<Path from={from} />);

interface Flight {
  readonly from: Keyframe;
  readonly to: Keyframe;
  readonly options: KeyframeAnimationOptions;
  finish: () => void;
}
/** The cards sent away so far, oldest first. jsdom does not animate: each one ends when told. */
let flights: Flight[] = [];

function animate(path: Keyframe[], options: KeyframeAnimationOptions) {
  const animation = { onfinish: null as (() => void) | null, cancel() {} };
  flights.push({
    from: path[0],
    to: path.at(-1)!,
    options,
    finish: () => act(() => animation.onfinish?.()),
  });
  return animation;
}

const click = (name: RegExp | string) =>
  fireEvent.click(screen.getByRole("button", { name }));
const deck = () => screen.getByRole("group", { name: "Baralho de semanas" });
const press = (key: "ArrowRight" | "ArrowLeft", more = {}) =>
  fireEvent.keyDown(deck(), { key, ...more });
/** The number of the card on top, as a student sees it. */
const onTop = () =>
  Number(/^\d+/.exec(screen.getByText(/^\d+ de \d+$/).textContent!));
/** The numbers of the cards on their way out, from the bottom of the pile to the top. */
const leaving = () =>
  screen
    .queryAllByTestId("leaving")
    .map((card) => Number(/Grade #(\d+)/.exec(card.textContent!)![1]));

function drag(by: number, down = 0) {
  fireEvent.pointerDown(deck(), { clientX: 300, clientY: 200 });
  fireEvent.pointerMove(deck(), { clientX: 300 + by, clientY: 200 + down });
  fireEvent.pointerUp(deck(), { clientX: 300 + by, clientY: 200 + down });
}

beforeEach(() => {
  flights = [];
  Object.defineProperty(HTMLElement.prototype, "animate", {
    configurable: true,
    value: animate,
  });
  // jsdom only captures a pointer that a real mouse has pressed.
  vi.spyOn(Element.prototype, "setPointerCapture").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  Reflect.deleteProperty(HTMLElement.prototype, "animate");
});

describe("a judged card leaves the deck", () => {
  it.each([
    ["the right arrow", () => press("ArrowRight"), 1, 1],
    ["the left arrow", () => press("ArrowLeft"), -1, 0],
    ["the button that keeps", () => click("Guardar"), 1, 1],
    ["the button that discards", () => click("Descartar"), -1, 0],
  ])("with %s, to its side", (_, judge, side, kept) => {
    openDeck();
    judge();
    // The decision does not wait for the card to be gone.
    expect(onTop()).toBe(2);
    expect(screen.getByText(new RegExp(`^${kept} guardada`))).toBeTruthy();
    expect(leaving()).toEqual([1]);
    const [flight] = flights;
    expect(flight.from).toMatchObject({ translate: "0px 0", rotate: "0deg" });
    expect(flight.to).toMatchObject({
      translate: `calc(${side * 100}% + 0px) 0`,
      rotate: `${side * 8}deg`,
    });
    expect(flight.options).toMatchObject({
      duration: 200,
      easing: "ease-out",
    });
    flight.finish();
    expect(leaving()).toEqual([]);
    expect(onTop()).toBe(2);
  });

  it.each([
    [100, "5deg", 1],
    [-100, "-5deg", -1],
    [300, "8deg", 1],
  ])("from where the mouse let it go, %i px away", (by, tilt, side) => {
    openDeck();
    drag(by);
    expect(onTop()).toBe(2);
    expect(leaving()).toEqual([1]);
    expect(flights[0].from).toMatchObject({
      translate: `${by}px 0`,
      rotate: tilt,
    });
    // It never comes back on its way out, however far it was.
    expect(flights[0].to).toMatchObject({
      translate: `calc(${side * 100}% + ${by}px) 0`,
    });
  });

  it.each([
    ["short", 40, 0],
    ["vertical", 80, 200],
  ])("but not after a %s drag", (_, by, down) => {
    openDeck();
    drag(by, down);
    expect(onTop()).toBe(1);
    expect(flights).toEqual([]);
  });

  it("only as a picture: out of the focus and of the screen reader", () => {
    openDeck();
    const before = deck();
    before.focus();
    press("ArrowRight");
    const card = screen.getByTestId("leaving");
    expect(card.closest("[inert]")).toBeTruthy();
    expect(card.closest("[aria-hidden]")).toBeTruthy();
    expect(before.contains(card)).toBe(false);
    expect(screen.getAllByRole("group", { name: /^Semana da/ })).toHaveLength(
      1,
    );
    expect(document.activeElement).toBe(before);
    expect(deck()).toBe(before);
  });

  it("one for each key, with the others still on their way", () => {
    openDeck();
    press("ArrowRight");
    press("ArrowLeft");
    press("ArrowRight");
    expect(onTop()).toBe(4);
    expect(screen.getByText(/^2 guardadas/)).toBeTruthy();
    // The first to go stays above the ones that were under it.
    expect(leaving()).toEqual([3, 2, 1]);
    flights[1].finish();
    expect(leaving()).toEqual([3, 1]);
    flights[0].finish();
    flights[2].finish();
    expect(leaving()).toEqual([]);
    expect(onTop()).toBe(4);
    expect(screen.getByText(/^2 guardadas/)).toBeTruthy();
    expect(flights).toHaveLength(3);
  });

  it("one for each repetition of a key held down", () => {
    openDeck();
    press("ArrowLeft");
    press("ArrowLeft", { repeat: true });
    press("ArrowLeft", { repeat: true });
    expect(onTop()).toBe(4);
    expect(leaving()).toEqual([3, 2, 1]);
  });

  it("at once, when the student asked for less motion", () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: true,
      addEventListener() {},
      removeEventListener() {},
    }));
    openDeck();
    press("ArrowRight");
    click("Descartar");
    drag(100);
    expect(onTop()).toBe(4);
    expect(screen.getByText(/^2 guardadas/)).toBeTruthy();
    expect(flights).toEqual([]);
    expect(leaving()).toEqual([]);
  });

  it("and comes back at once when it is undone on its way", () => {
    openDeck();
    press("ArrowRight");
    press("ArrowRight");
    click("Desfazer");
    expect(onTop()).toBe(2);
    expect(screen.getByText(/^1 guardada/)).toBeTruthy();
    // The one before it was not undone, and goes on.
    expect(leaving()).toEqual([1]);
    press("ArrowLeft");
    expect(onTop()).toBe(3);
    expect(screen.getByText(/^1 guardada/)).toBeTruthy();
    expect(leaving()).toEqual([2, 1]);
  });

  it("also when it is the last one, over the choice of what to take", () => {
    openDeck({ index: 4, history: [] });
    press("ArrowRight");
    expect(
      screen.getByRole("heading", { name: /Qual você quer levar/ }),
    ).toBeTruthy();
    expect(leaving()).toEqual([5]);
    flights[0].finish();
    expect(leaving()).toEqual([]);
    click("Desfazer");
    expect(onTop()).toBe(5);
    expect(screen.getByText(/^0 guardadas/)).toBeTruthy();
  });

  it("and is back on top when the last one is undone on its way", () => {
    openDeck({ index: 4, history: [] });
    click("Descartar");
    expect(leaving()).toEqual([5]);
    click("Desfazer");
    expect(onTop()).toBe(5);
    expect(leaving()).toEqual([]);
  });

  it("but not with the arrows of the opinions, open over it", () => {
    openDeck();
    const opinions = document.createElement("dialog");
    deck().append(opinions);
    fireEvent.keyDown(opinions, { key: "ArrowRight" });
    opinions.remove();
    expect(onTop()).toBe(1);
    expect(flights).toEqual([]);
  });

  it("and does not hold the deck that a new weight deals again", () => {
    openDeck();
    press("ArrowRight");
    click("Pesos e nota");
    click("Diminuir o peso de Sem sábado");
    expect(onTop()).toBe(1);
    // A deck being dealt cannot be judged.
    press("ArrowRight");
    drag(100);
    expect(onTop()).toBe(1);
    expect(flights).toHaveLength(1);
    flights[0].finish();
    expect(leaving()).toEqual([]);
    click("Baralho pronto");
    expect(onTop()).toBe(1);
    expect(screen.getByText(/^1 guardada/)).toBeTruthy();
    press("ArrowLeft");
    expect(onTop()).toBe(2);
    expect(leaving()).toEqual([1]);
  });
});
