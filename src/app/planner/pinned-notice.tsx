import { conflictOf } from "../../planner/blocked";
import { weekInWords } from "./blocked-notice";
import type { Choices } from "./choices";
import { COURSE_BUTTON, thenToTitle } from "./then-to-title";
import { useWorkspace } from "./workspace";

export function withoutPin(pinned: Choices["pinned"], course: string) {
  return Object.fromEntries(
    Object.entries(pinned).filter(([code]) => code !== course),
  );
}

/**
 * The sections pinned by hand stay in the search with a class in an hour marked "Não posso"
 * (ADR 0069). On the panel of the week, the ones on the calendar are told right under it.
 */
export function PinnedNotice() {
  const { pinnedInBlocked, blocked, choices, choose, names, panel, open } =
    useWorkspace();
  const onScreen = panel === "week" ? (open?.picks ?? []) : [];
  const told = pinnedInBlocked.filter(
    (section) =>
      !onScreen.some(
        ({ course, id }) => course === section.course && id === section.id,
      ),
  );
  if (told.length === 0) return null;
  return (
    <div className="mt-3 space-y-2 rounded-card border border-bad bg-bad-soft p-3 text-sm">
      {told.map((section) => (
        <div key={section.course} className="space-y-2">
          <p>
            Você fixou a turma {section.id} de{" "}
            {names.get(section.course) ?? section.course}, com aula em{" "}
            <b>{weekInWords(conflictOf([section], blocked))}</b>, e marcou que
            não pode. Ela continua nas grades.
          </p>
          <button
            type="button"
            className={COURSE_BUTTON}
            onClick={() =>
              thenToTitle(() =>
                choose({ pinned: withoutPin(choices.pinned, section.course) }),
              )
            }
          >
            Soltar a turma
          </button>
        </div>
      ))}
    </div>
  );
}
