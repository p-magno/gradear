import type { PlannedSchedule } from "../../planner/plan";
import { describeTimes } from "../../text/format";

/** The whole row says it in words, so that colour is never the only cue. */
function Row({ title, cells }: { title: string; cells: readonly string[] }) {
  const differs = new Set(cells).size > 1;
  return (
    <tr className={differs ? "bg-accent-soft" : ""}>
      <th scope="row" className="p-2 text-left font-medium">
        {differs && (
          <svg
            aria-hidden
            className="mr-1 inline text-accent-hover"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            stroke="currentColor"
            fill="none"
            strokeWidth="2"
          >
            <path d="M3 7h17l-4-4m5 14H4l4 4" />
          </svg>
        )}
        {title}
      </th>
      {cells.map((cell, i) => (
        <td key={i} className="p-2 tabular-nums">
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
  children,
}: {
  label: string;
  first: string;
  ranks: readonly number[];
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
                Grade {rank}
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
  onClose,
}: {
  schedules: readonly PlannedSchedule[];
  ranked?: readonly PlannedSchedule[];
  names: ReadonlyMap<string, string>;
  onClose: () => void;
}) {
  const courses = [
    ...new Set(schedules.flatMap((s) => s.picks.map((p) => p.course))),
  ];
  const [reference] = schedules;
  const ranks = schedules.map((schedule) => ranked.indexOf(schedule) + 1);
  return (
    <section
      aria-labelledby="compare-title"
      className="mt-4 space-y-4 rounded-card border border-line bg-surface p-4"
    >
      <div className="flex items-center justify-between gap-3">
        <h2 id="compare-title" className="text-lg font-bold">
          Comparar {schedules.length} grades
        </h2>
        <button
          type="button"
          onClick={onClose}
          className="min-h-11 rounded-control border border-line-strong px-3 text-sm md:min-h-9"
        >
          Fechar
        </button>
      </div>
      <p className="text-sm text-ink-muted">
        As linhas destacadas são as que mudam entre as grades.
      </p>
      <Table label="Nota" first="Critério" ranks={ranks}>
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
      <Table label="Turmas" first="Disciplina" ranks={ranks}>
        {courses.map((course) => (
          <Row
            key={course}
            title={names.get(course) ?? course}
            cells={schedules.map((s) => {
              const pick = s.picks.find((p) => p.course === course);
              return pick
                ? `turma ${pick.id} · ${describeTimes(pick)}`
                : "fora";
            })}
          />
        ))}
      </Table>
    </section>
  );
}
