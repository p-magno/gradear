import type { WeekMask } from "../../engine/week-mask";
import type { Release } from "../../planner/blocked";
import { plural } from "../../text/format";
import { weekInWords } from "./blocked-notice";
import { COURSE_BUTTON, thenToTitle } from "./then-to-title";
import { useWorkspace } from "./workspace";

/** "5 grades", or "pelo menos 5 grades" when the time ended before the count did. */
export const schedulesInWords = ({
  found,
  complete,
}: Pick<Release, "found" | "complete">) =>
  `${complete ? "" : "pelo menos "}${plural(found, "grade", "grades")}`;

/**
 * Hours marked "Não posso" to let go of, all the ones of a button with one touch (ADR 0069). With
 * `found`, it says how many Schedules that gives.
 */
export function ReleaseButtons({
  options,
}: {
  options: readonly (Release | { readonly week: WeekMask })[];
}) {
  const { mark } = useWorkspace();
  return (
    <ul className="space-y-2">
      {options.map((option) => (
        <li key={option.week.join()}>
          <button
            type="button"
            onClick={() => thenToTitle(() => mark(option.week, null))}
            className={COURSE_BUTTON}
          >
            Liberar {weekInWords(option.week)}
            {"found" in option && (
              <>
                {" "}
                <span className="whitespace-nowrap">
                  ({schedulesInWords(option)})
                </span>
              </>
            )}
          </button>
        </li>
      ))}
    </ul>
  );
}
