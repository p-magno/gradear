import { useSyncExternalStore } from "react";
import { exampleWeek } from "../entry/example-week";
import type { Choices } from "../planner/choices";
import { useWorkspace } from "../planner/workspace";
import { STEPS } from "./steps";

interface Tour {
  readonly step: number;
  /** What the student had before the example courses came in; null when they were not needed. */
  readonly before: Choices | null;
  /** The example courses, to know if the student changed them on the way. */
  readonly lent: string;
}

/** Only in memory: a reload ends the tour, and it never starts by itself. */
let tour: Tour | null = null;
const listeners = new Set<() => void>();
function set(next: Tour | null) {
  tour = next;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

const codesOf = ({ wanted }: Pick<Choices, "wanted">) =>
  wanted.map(({ code }) => code).join();

/** The tour of the site, over the real screens. */
export function useTour() {
  const { offering, choices, choose, go, title } = useWorkspace();
  const now = useSyncExternalStore(
    subscribe,
    () => tour,
    () => null,
  );

  function start() {
    // Asked for again on the way: the example is already in.
    if (now) return move(0);
    const example =
      choices.wanted.length === 0
        ? exampleWeek(offering, choices.campuses, [])
        : null;
    const wanted =
      example?.picks.map(({ course }) => ({ code: course, required: true })) ??
      [];
    if (example) choose({ wanted });
    set({
      step: 0,
      before: example ? choices : null,
      lent: codesOf({ wanted }),
    });
    go(STEPS[0].panel);
  }
  function move(step: number) {
    if (!now || !STEPS[step]) return;
    set({ ...now, step });
    go(STEPS[step].panel);
  }
  /** Whether the courses on the list are still the ones of the example. */
  const borrowed = !!now?.before && codesOf(choices) === now.lent;
  /**
   * Ends it. The example leaves with it, unless the student changed the list or chose to keep it.
   * "done" goes on to the guided path; "leave" stays where the student is.
   */
  function end(how: "leave" | "keep" | "done") {
    const before = now?.before;
    set(null);
    if (borrowed && before && how !== "keep") {
      // Only what is about the example goes back; weights, campus and the rest stay as they are.
      const { wanted, pinned, favourites, prefer, alternatives } = before;
      choose({ wanted, pinned, favourites, prefer, alternatives });
      go("start", before.selected);
    } else if (how !== "leave") go("guide");
    title.current?.focus({ preventScroll: true });
  }
  return { on: now !== null, step: now?.step ?? 0, borrowed, start, move, end };
}
