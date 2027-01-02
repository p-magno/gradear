import { exampleWeek, mostTold } from "../entry/example-week";
import { offerOf, openOnDeck } from "../guide/session";
import type { Choices } from "../planner/choices";
import { useWorkspace } from "../planner/workspace";
import { setTour, useTourState } from "./state";
import { STEPS } from "./steps";

/** The list as the student sees it: a course that became optional is a change too. */
const listed = ({ wanted }: Pick<Choices, "wanted">) =>
  wanted.map(({ code, required }) => (required ? code : `${code}~`)).join();

/** The tour of the site, over the real screens. */
export function useTour() {
  const {
    offering,
    maxCredits,
    reviews,
    reviewsPublished,
    unblocked,
    choices,
    choose,
    chooseWanted,
    go,
    title,
  } = useWorkspace();
  const now = useTourState();
  const { campuses } = choices;
  /** Whether the courses on the list are still the ones of the example. */
  const borrowed = !!now?.before && listed(choices) === now.lent;

  /** The courses of an example week at the campuses accepted now; none when no week fits. */
  function example() {
    const told = reviewsPublished ? mostTold(offering, campuses, reviews) : [];
    const week = exampleWeek(offering, campuses, told, maxCredits);
    return (week?.picks ?? []).map(({ course }) => ({
      code: course,
      required: true,
    }));
  }
  function start() {
    // Asked for again on the way: the example is already in.
    if (now) return move(0);
    const wanted = choices.wanted.length === 0 ? example() : [];
    if (wanted.length > 0) choose({ wanted });
    setTour({
      step: 0,
      before: wanted.length > 0 ? choices : null,
      lent: listed({ wanted }),
    });
    go(STEPS[0].panel);
  }
  /**
   * Who turns away a campus of the example gets another, or the next steps would be empty. When
   * none fits, the old one stays and the next change of campus tries again.
   */
  function renew() {
    if (!now?.before || !borrowed || now.without === campuses.join()) return;
    if (now.before.campuses.every((c) => campuses.includes(c))) return;
    const wanted = example();
    if (wanted.length === 0) {
      setTour({ ...now, without: campuses.join() });
      return;
    }
    chooseWanted(wanted);
    setTour({
      ...now,
      before: { ...now.before, campuses },
      lent: listed({ wanted }),
      without: undefined,
    });
  }
  function move(step: number) {
    if (!now || !STEPS[step]) return;
    setTour({ ...now, step });
    if (STEPS[step].deck) openOnDeck(offerOf(offering, unblocked?.candidates));
    go(STEPS[step].panel);
  }
  /**
   * Ends it. The example leaves with it, unless the student changed the list or chose to keep it.
   * "done" goes on to the guided path; "leave" stays where the student is.
   */
  function end(how: "leave" | "keep" | "done") {
    const before = now?.before;
    setTour(null);
    if (borrowed && before && how !== "keep") {
      // Only what is about the example goes back; weights, campus and the rest stay as they are.
      const { wanted, pinned, favourites, professors, alternatives } = before;
      choose({ wanted, pinned, favourites, professors, alternatives });
      go("start", before.selected);
    } else if (how !== "leave") go("guide");
    title.current?.focus({ preventScroll: true });
  }
  return {
    on: now !== null,
    step: now?.step ?? 0,
    borrowed,
    start,
    move,
    renew,
    end,
  };
}
