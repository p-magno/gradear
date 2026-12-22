import { exampleWeek, mostTold } from "../entry/example-week";
import { offerOf, openOnDeck } from "../guide/session";
import type { Choices } from "../planner/choices";
import { useWorkspace } from "../planner/workspace";
import { setTour, useTourState } from "./state";
import { STEPS } from "./steps";

const codesOf = ({ wanted }: Pick<Choices, "wanted">) =>
  wanted.map(({ code }) => code).join();

/** The tour of the site, over the real screens. */
export function useTour() {
  const {
    offering,
    reviews,
    reviewsPublished,
    request,
    choices,
    choose,
    go,
    title,
  } = useWorkspace();
  const now = useTourState();

  function start() {
    // Asked for again on the way: the example is already in.
    if (now) return move(0);
    const example =
      choices.wanted.length === 0
        ? exampleWeek(
            offering,
            choices.campuses,
            reviewsPublished
              ? mostTold(offering, choices.campuses, reviews)
              : [],
          )
        : null;
    const wanted =
      example?.picks.map(({ course }) => ({ code: course, required: true })) ??
      [];
    if (example) choose({ wanted });
    setTour({
      step: 0,
      before: example ? choices : null,
      lent: codesOf({ wanted }),
    });
    go(STEPS[0].panel);
  }
  function move(step: number) {
    if (!now || !STEPS[step]) return;
    setTour({ ...now, step });
    if (STEPS[step].deck) openOnDeck(offerOf(offering, request?.candidates));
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
    setTour(null);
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
