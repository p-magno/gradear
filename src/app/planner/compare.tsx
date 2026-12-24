import { type ProfessorChoices, avoidedIn } from "../../planner/professors";
import { AvoidedNotice } from "../professors/avoided-notice";
import type { PlannedSchedule } from "../../planner/plan";
import { MiniWeek } from "./mini-week";
import { Icon } from "./navigation";
import { ScoreRing } from "./score";
import { type Look, colorsOf } from "./schedule-list";
import { describeTimes, personName } from "../../text/format";
import type { Reviews } from "../../adapters/unb/reviews";
import { shortTold } from "../ratings/summary";

/** The whole row says it in words, so that colour is never the only cue. */
function Row({ title, cells }: { title: string; cells: readonly string[] }) {
  const differs = new Set(cells).size > 1;
  return (
    <tr className={differs ? "bg-accent-soft" : ""}>
      <th scope="row" className="p-2 text-left font-medium">
        {differs && (
          <Icon name="compare" className="mr-1 inline size-4 text-accent" />
        )}
        {title}
      </th>
      {cells.map((cell, i) => (
        <td
          key={i}
          className={`p-2 tabular-nums ${differs ? "font-semibold text-accent" : ""}`}
        >
          {cell}
          {differs && i === cells.length - 1 && (
            <span className="sr-only"> diferente</span>
          )}
        </td>
      ))}
    </tr>
  );
}

function Table({
  label,
  first,
  ranks,
  title,
  children,
}: {
  label: string;
  first: string;
  ranks: readonly number[];
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className="w-full text-sm">
        <thead className="bg-surface-2 text-left text-ink-muted">
          <tr>
            <th scope="col" className="p-2 font-medium">
              {first}
            </th>
            {ranks.map((rank) => (
              <th key={rank} scope="col" className="p-2 font-medium">
                {title} {rank}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

/** Two or three schedules side by side; what differs is marked (ADR 0005). */
export function Compare({
  schedules,
  ranked = schedules,
  names,
  looks = new Map(),
  title = "Grade",
  reviews,
  professors = {},
  onClose,
}: {
  schedules: readonly PlannedSchedule[];
  ranked?: readonly PlannedSchedule[];
  names: ReadonlyMap<string, string>;
  looks?: ReadonlyMap<string, Look>;
  /** What each column is called, before its number. */
  title?: string;
  /** Only when the ratings may be shown (ADR 0028). */
  reviews?: Reviews;
  professors?: ProfessorChoices;
  onClose: () => void;
}) {
  const courses = [
    ...new Set(schedules.flatMap((s) => s.picks.map((p) => p.course))),
  ];
  const [reference] = schedules;
  const ranks = schedules.map((schedule) => ranked.indexOf(schedule) + 1);
  const colors = colorsOf(looks);
  return (
    <div className="mt-4 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-ink-muted">
          As linhas destacadas são as que mudam entre as grades.
        </p>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-control border border-line px-3 text-sm font-semibold hover:bg-tint md:min-h-9"
        >
          Fechar
        </button>
      </div>
      <ul
        aria-label="Semanas lado a lado"
        className="grid gap-3"
        style={{ gridTemplateColumns: `repeat(${schedules.length}, 1fr)` }}
      >
        {schedules.map((schedule, i) => (
          <li
            key={ranks[i]}
            className="flex flex-col items-center gap-2 rounded-card border border-line p-3"
          >
            <ScoreRing score={schedule.score} size={48} />
            <b className="text-sm">
              {title} {ranks[i]}
            </b>
            <MiniWeek
              picks={schedule.picks}
              colors={colors}
              className="w-full max-w-[140px]"
            />
            <AvoidedNotice names={avoidedIn(schedule.picks, professors)} />
          </li>
        ))}
      </ul>
      <Table label="Nota" first="Critério" ranks={ranks} title={title}>
        <Row
          title="Nota"
          cells={schedules.map((s) => String(Math.round(s.score)))}
        />
        {reference.parts.map(({ id, label }) => (
          <Row
            key={id}
            title={label}
            cells={schedules.map((s) => {
              const part = s.parts.find((p) => p.id === id);
              return `${Math.round(part?.points ?? 0)} pontos`;
            })}
          />
        ))}
      </Table>
      <Table label="Turmas" first="Disciplina" ranks={ranks} title={title}>
        {courses.map((course) => (
          <Row
            key={course}
            title={looks.get(course)?.short ?? names.get(course) ?? course}
            cells={schedules.map((s) => {
              const pick = s.picks.find((p) => p.course === course);
              return pick
                ? `turma ${pick.id} · ${describeTimes(pick)}`
                : "fora";
            })}
          />
        ))}
      </Table>
      {reviews && (
        <Table label="Docentes" first="Docentes" ranks={ranks} title={title}>
          {courses.map((course) => (
            <Row
              key={course}
              title={looks.get(course)?.short ?? names.get(course) ?? course}
              cells={schedules.map((s) => {
                const pick = s.picks.find((p) => p.course === course);
                if (!pick) return "fora";
                return (
                  pick.professors
                    .map(
                      (name) =>
                        `${personName(name)}: ${shortTold(reviews, course, name)}`,
                    )
                    .join("; ") || "a definir"
                );
              })}
            />
          ))}
        </Table>
      )}
    </div>
  );
}
