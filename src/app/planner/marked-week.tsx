import type { WeekMask } from "../../engine/week-mask";
import { type ReactNode, useState } from "react";
import { blocksIn, clashes } from "../../engine/week-mask";
import { conflictOf } from "../../planner/blocked";
import { plural } from "../../text/format";
import { weekInWords } from "./blocked-notice";
import { ReleaseButtons, schedulesInWords } from "./release-buttons";
import { scheduleKey } from "./schedule-list";
import { withoutPin } from "./pinned-notice";
import { COURSE_BUTTON, thenToTitle } from "./then-to-title";
import { Week } from "./week";
import { useWorkspace } from "./workspace";

/** What to do when the open Schedule has a class where the student cannot be. */
function WhatNow({ others }: { others: WeekMask }) {
  const { schedules, plan, searching, choose } = useWorkspace();
  const best = schedules.at(0);
  if (searching) return <p>Procurando outra grade…</p>;
  if (plan && best) {
    return (
      <button
        type="button"
        className="primary"
        onClick={() =>
          thenToTitle(() => choose({ selected: scheduleKey(best) }))
        }
      >
        Ver outra · {schedulesInWords(plan)}
      </button>
    );
  }
  const releases = plan?.freeing?.releases ?? [];
  return (
    <>
      <p>
        {plan?.complete
          ? "Nenhuma outra cabe nos horários em que você pode."
          : "Nenhuma outra apareceu a tempo."}{" "}
        Para ter grade, libere:
      </p>
      {/* Without its own hours in the way, this same schedule fits. */}
      <ReleaseButtons
        options={releases.length > 0 ? releases : [{ week: others }]}
      />
    </>
  );
}

/** The open Schedule never leaves by itself: it stays, says what is wrong and how to get out. */
function ConflictNotice() {
  const { open, blocked, conflict, choices, choose, names } = useWorkspace();
  if (!open || blocksIn(conflict) === 0) return null;
  const { pinned } = choices;
  const isHeld = ({ course, id }: { course: string; id: string }) =>
    pinned[course] === id;
  const held = open.picks.filter(
    (pick) => isHeld(pick) && clashes(pick.week, blocked),
  );
  const others = conflictOf(
    open.picks.filter((pick) => !isHeld(pick)),
    blocked,
  );
  return (
    <div className="mt-3 rounded-card border border-bad bg-bad-soft p-3 text-sm">
      <p role="alert">
        Esta grade tem aula em <b>{weekInWords(conflict)}</b>, e você marcou que
        não pode.
      </p>
      {held.map(({ course, id }) => (
        <div key={course} className="mt-2 space-y-2">
          <p>
            Você fixou a turma {id} de {names.get(course) ?? course}: ela
            continua em todas as grades com essa disciplina.
          </p>
          <button
            type="button"
            className={COURSE_BUTTON}
            onClick={() =>
              thenToTitle(() => choose({ pinned: withoutPin(pinned, course) }))
            }
          >
            Soltar a turma
          </button>
        </div>
      ))}
      {/* Another schedule would have the same pinned section. */}
      {blocksIn(others) > 0 && (
        <div className="mt-2 space-y-2">
          <WhatNow others={others} />
        </div>
      )}
    </div>
  );
}

/** The week of the open Schedule with the hours to mark, and what the marks did to the search. */
export function MarkedWeek({ record }: { record?: ReactNode }) {
  const { open, names, looks, avoid, blocked, mark, removed } = useWorkspace();
  /** Only who changed a mark here needs to hear that none is left. */
  const [changed, setChanged] = useState(false);
  if (!open) return null;
  let effect = "";
  if (removed > 0) {
    effect = `“Não posso” tirou ${plural(removed, "turma", "turmas")} da busca.`;
  } else if (blocksIn(blocked) > 0) {
    effect = "“Não posso” não tirou nenhuma turma da busca.";
  } else if (changed) {
    effect = "Nenhuma turma fora da busca por horário.";
  }
  return (
    <Week
      picks={open.picks}
      names={names}
      looks={looks}
      avoid={avoid}
      blocked={blocked}
      onMark={(at, as) => {
        setChanged(true);
        mark(at, as);
      }}
      record={record}
    >
      <p role="status" className="mt-2 text-sm font-medium">
        {effect}
      </p>
      <ConflictNotice />
    </Week>
  );
}
