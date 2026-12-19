import type { PlannedSchedule } from "../../planner/plan";
import { describeTimes } from "../../text/format";

/** The whole row says it in words, so that colour is never the only cue. */
function Row({ title, cells }: { title: string; cells: readonly string[] }) {
  const differs = new Set(cells).size > 1;
  return (
    <tr className={differs ? "bg-accent-soft" : ""}>
      <th scope="row" className="py-2 pr-3 text-left font-medium">
        {title}
      </th>
      {cells.map((cell, i) => (
        <td key={i} className="py-2 pr-3 tabular-nums">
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
  count,
  children,
}: {
  label: string;
  first: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <div className="overflow-x-auto">
      <table aria-label={label} className="w-full text-sm">
        <thead className="text-left text-ink-muted">
          <tr>
            <th scope="col" className="py-2 pr-3 font-medium">
              {first}
            </th>
            {Array.from({ length: count }, (_, i) => (
              <th key={i} scope="col" className="py-2 pr-3 font-medium">
                Grade {i + 1}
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
  names,
  onClose,
}: {
  schedules: readonly PlannedSchedule[];
  names: ReadonlyMap<string, string>;
  onClose: () => void;
}) {
  const courses = [
    ...new Set(schedules.flatMap((s) => s.picks.map((p) => p.course))),
  ];
  const [reference] = schedules;
  return (
    <section
      aria-labelledby="compare-title"
      className="mt-4 space-y-4 rounded-card border border-accent bg-surface p-4"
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
      <Table label="Nota" first="Critério" count={schedules.length}>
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
      <Table label="Turmas" first="Disciplina" count={schedules.length}>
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
