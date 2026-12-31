import { wholeCredits } from "../../curriculum/credit-limit";
import { flushSync } from "react-dom";
import { type Drop, type ClashGroup, clashGroups } from "../../planner/way-out";
import type { Plan } from "../../planner/plan";
import { describeTimes, listOf, plural } from "../../text/format";
import { useWorkspace } from "./workspace";

export const TOO_MANY_WEEKS =
  "São combinações demais e nenhuma apareceu a tempo. Fixe uma turma ou tire uma disciplina.";

const COURSE_BUTTON =
  "min-h-11 rounded-control border border-line-strong bg-surface px-3 py-2 text-left text-sm md:min-h-9";

/** "A e B batem: seg e qua 16:00–17:50." */
function clashText(group: ClashGroup, nameOf: (code: string) => string) {
  const courses = listOf(group.courses.map(nameOf));
  const trip = "não dá tempo de ir de um campus ao outro";
  if (group.meetings.length === 0) return `Entre ${courses} ${trip}.`;
  const each = group.courses.length > 2 ? " entre si" : "";
  const orTrip = group.trip ? `, ou ${trip}` : "";
  return `${courses} batem${each}: ${describeTimes(group)}${orTrip}.`;
}

/**
 * The courses each option keeps, when that is the shorter way to say it: with three at the same
 * time, "fique com esta" is clearer than naming the two that go. Not when a course goes in every
 * option: no button would name it, and it would leave in silence.
 */
function keptBy(drops: readonly Drop[]): string[][] | null {
  const involved = [...new Set(drops.flatMap(({ courses }) => courses))];
  const kept = drops.map(({ courses }) =>
    involved.filter((code) => !courses.includes(code)),
  );
  const short = kept.every(
    (codes, i) => codes.length > 0 && codes.length <= drops[i].courses.length,
  );
  const told = new Set(kept.flat());
  return short && involved.every((code) => told.has(code)) ? kept : null;
}

/**
 * For a button that leaves the screen with what it changes: the focus goes to the title, already
 * with its new text, which is what a screen reader reads. By its id: `title` may still hold the
 * one of a hidden panel when the address opened this one.
 */
function thenToTitle(change: () => void) {
  flushSync(change);
  document.getElementById("panel-title")?.focus({ preventScroll: true });
}

/** One button for each choice: a touch makes the others "Se couber", and the search runs again. */
function Options({
  drops,
  others,
}: {
  drops: readonly Drop[];
  others: string;
}) {
  const { choices, choose, names } = useWorkspace();
  const nameOf = (code: string) => names.get(code) ?? code;
  const size = drops[0].courses.length;
  const kept = size > 1 ? keptBy(drops) : null;
  let which = "Escolha quais:";
  if (kept) {
    which =
      kept[0].length > 1
        ? "Escolha com quais ficar:"
        : "Escolha com qual ficar:";
  }
  function letGo(courses: readonly string[]) {
    thenToTitle(() =>
      choose({
        wanted: choices.wanted.map((w) =>
          courses.includes(w.code) ? { ...w, required: false } : w,
        ),
      }),
    );
  }
  return (
    <>
      <p className="font-medium">
        {size === 1
          ? "Se uma destas virar “Se couber”, aparecem grades:"
          : `Para aparecer grade, ${size} obrigatórias precisam virar “Se couber”. ${which}`}
      </p>
      <ul className="space-y-2">
        {drops.map(({ courses, found, complete }, i) => (
          <li key={courses.join()}>
            <button
              type="button"
              onClick={() => letGo(courses)}
              className={COURSE_BUTTON}
            >
              {kept
                ? `Ficar com ${listOf(kept[i].map(nameOf))}`
                : listOf(courses.map(nameOf))}{" "}
              <span className="whitespace-nowrap">
                ({complete ? "" : "pelo menos "}
                {plural(found, "grade", "grades")})
              </span>
            </button>
          </li>
        ))}
      </ul>
      {others && <p className="text-sm">{others}</p>}
    </>
  );
}

/** What stands in the way of a schedule, and a touch to get out of it (ADR 0061). */
export function WayOut({ plan }: { plan: Plan }) {
  const { degree, request, choices, choose, names } = useWorkspace();
  const { drops, deadEnd, complete } = plan;
  const max = request?.credits.max;
  const matrixLimit = wholeCredits(degree?.maxHoursPerTerm);
  const nameOf = (code: string) => names.get(code) ?? code;
  const reasons: string[] = [];
  let noOption = "";
  if (!complete) noOption = TOO_MANY_WEEKS;
  else if (drops.length === 0) {
    if (!deadEnd?.searched) {
      noOption =
        "Não deu tempo de achar quais tirar. Passe uma obrigatória para “Se couber” ou tire uma da lista.";
    } else if (deadEnd.tooManyCredits) {
      noOption = `Nenhuma disciplina da lista cabe sozinha: ${matrixLimit ? "a sua matriz permite" : "o Gradear monta"} até ${max} créditos por semestre. Troque alguma.`;
    } else {
      noOption =
        "Só com estas disciplinas não sai grade. Troque alguma ou junte outra.";
    }
  }
  let others = "";
  if (deadEnd?.more) {
    others = `Há outras escolhas além destas ${drops.length}.`;
  } else if (!deadEnd?.searched) {
    others = "O tempo acabou antes de olhar todas: pode haver outras.";
  }
  if (deadEnd && !(deadEnd.searched && noOption)) {
    reasons.push(
      ...clashGroups(deadEnd.clashes).map((group) => clashText(group, nameOf)),
    );
    if (deadEnd.tooManyCredits) {
      reasons.push(
        `Juntas, as obrigatórias passam de ${max} créditos, o máximo ${matrixLimit ? "da sua matriz" : "que o Gradear monta"} por semestre.`,
      );
    }
    if (deadEnd.together) {
      reasons.push(
        "Nenhuma dupla bate sozinha, mas as turmas que entram na busca não deixam pegar todas juntas.",
      );
    }
  }
  return (
    <div className="mt-3 space-y-3 rounded-card border border-bad bg-bad-soft p-4">
      {Object.keys(choices.pinned).length > 0 && (
        <button
          type="button"
          onClick={() => thenToTitle(() => choose({ pinned: {} }))}
          className="min-h-11 rounded-control bg-accent px-3 text-sm font-medium text-on-accent md:min-h-9"
        >
          Soltar as turmas fixadas
        </button>
      )}
      {reasons.map((reason) => (
        <p key={reason}>{reason}</p>
      ))}
      {noOption ? <p>{noOption}</p> : <Options drops={drops} others={others} />}
    </div>
  );
}
