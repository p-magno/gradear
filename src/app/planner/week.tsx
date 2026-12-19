import { type CSSProperties, useState } from "react";
import { DAY_BLOCKS } from "../../adapters/unb/meeting-time";
import type { Section } from "../../engine/section";
import type { WeekMask } from "../../engine/week-mask";
import {
  DAY_NAMES,
  describePlace,
  personName,
  spansOf,
  type TimeSpan,
} from "../../text/format";

/** Where the evening starts; it is drawn only when there is something in it. */
const EVENING = DAY_BLOCKS.findIndex(({ starts }) => starts >= "18:00");
const COLORS = 7;

interface DrawnClass extends TimeSpan {
  readonly section: Section;
  readonly name: string;
  readonly color: number;
}

function classesOf(
  picks: readonly Section[],
  names: ReadonlyMap<string, string>,
): DrawnClass[] {
  return picks
    .flatMap((section, i) =>
      spansOf(section.meetings).map((span) => ({
        ...span,
        section,
        name: names.get(section.course) ?? section.course,
        color: (i % COLORS) + 1,
      })),
    )
    .sort((a, b) => a.day - b.day || a.first - b.first);
}

function isOn(week: WeekMask, day: number, block: number): boolean {
  return (week[day] & (1 << block)) !== 0;
}

function toggle(week: WeekMask, day: number, block: number): WeekMask {
  const next: [...WeekMask] = [...week];
  next[day] ^= 1 << block;
  return next;
}

export function Week({
  picks,
  names,
  avoid,
  onAvoid,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  avoid: WeekMask;
  onAvoid: (avoid: WeekMask) => void;
}) {
  const [asTable, setAsTable] = useState(false);
  const classes = classesOf(picks, names);
  return (
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <h3 className="font-semibold">Horários de aula</h3>
        <button
          type="button"
          onClick={() => setAsTable(!asTable)}
          className="min-h-11 rounded-control border border-line-strong px-3 text-sm font-medium hover:bg-surface-2 md:min-h-9"
        >
          {asTable ? "Ver em calendário" : "Ver em tabela"}
        </button>
      </div>
      {asTable ? (
        <ClassTable classes={classes} />
      ) : (
        <Calendar classes={classes} avoid={avoid} onAvoid={onAvoid} />
      )}
      <Avoided classes={classes} avoid={avoid} onAvoid={onAvoid} />
    </div>
  );
}

function Calendar({
  classes,
  avoid,
  onAvoid,
}: {
  classes: readonly DrawnClass[];
  avoid: WeekMask;
  onAvoid: (avoid: WeekMask) => void;
}) {
  const evening =
    classes.some(({ last }) => last >= EVENING) ||
    avoid.some((day) => day >> EVENING !== 0);
  const blocks = DAY_BLOCKS.slice(0, evening ? undefined : EVENING);
  const taken = new Set(
    classes.flatMap(({ day, first, last }) =>
      Array.from({ length: last - first + 1 }, (_, i) => `${day}-${first + i}`),
    ),
  );
  return (
    <>
      <div
        className="@container grid gap-px overflow-hidden rounded-control border border-line bg-line text-xs"
        style={{
          gridTemplateColumns: "2.6rem repeat(6, minmax(0, 1fr))",
          gridTemplateRows: `2rem repeat(${blocks.length}, 2.75rem)`,
        }}
      >
        <div className="bg-surface-2" />
        {DAY_NAMES.map((day) => (
          <div
            key={day}
            className="grid place-items-center bg-surface-2 font-medium"
          >
            <abbr title={day} className="no-underline">
              {day.slice(0, 3)}
            </abbr>
          </div>
        ))}
        {blocks.map(({ starts }, block) => (
          <div
            key={starts}
            className="bg-surface px-1 pt-0.5 text-right text-ink-muted tabular-nums"
            style={{ gridColumn: 1, gridRow: block + 2 }}
          >
            {starts}
          </div>
        ))}
        {blocks.flatMap(({ starts }, block) =>
          DAY_NAMES.map((name, day) => {
            if (taken.has(`${day}-${block}`)) return null;
            const avoided = isOn(avoid, day, block);
            return (
              <button
                key={`${day}-${block}`}
                type="button"
                aria-pressed={avoided}
                aria-label={`Evitar ${name} ${starts}`}
                onClick={() => onAvoid(toggle(avoid, day, block))}
                style={{ gridColumn: day + 2, gridRow: block + 2 }}
                className={`focus-visible:z-10 focus-visible:-outline-offset-2 ${
                  avoided
                    ? "border border-dashed border-mid bg-mid-soft font-medium text-mid"
                    : "bg-surface text-transparent hover:bg-mid-soft hover:text-mid focus-visible:text-mid"
                }`}
              >
                evitar
              </button>
            );
          }),
        )}
        {classes.map(({ section, name, color, ...span }) => {
          const { day, first, last, starts, ends } = span;
          const unwanted = avoid[day] & (((2 << (last - first)) - 1) << first);
          return (
            <div
              key={`${section.course}-${day}-${first}`}
              data-testid="class"
              role="img"
              aria-label={`${name}, ${DAY_NAMES[day]} ${starts}–${ends}, ${describePlace(section)}${unwanted ? ", num horário que você quer evitar" : ""}`}
              title={`${name} · turma ${section.id} · ${starts}–${ends}`}
              style={
                {
                  gridColumn: day + 2,
                  gridRow: `${first + 2} / ${last + 3}`,
                  "--category": `var(--cat-${color})`,
                } as CSSProperties
              }
              className={`meeting flex flex-col justify-center overflow-hidden px-0.5 text-center leading-tight @min-[34rem]:px-1.5 @min-[34rem]:text-left ${unwanted ? "border-2 border-dashed border-mid-soft" : ""}`}
            >
              <span className="font-mono font-semibold whitespace-pre-line [overflow-wrap:anywhere] @min-[34rem]:hidden">
                {section.course.replace(/\d/, "\n$&")}
              </span>
              <span className="hidden font-semibold break-words hyphens-auto @min-[34rem]:line-clamp-2">
                {name}
              </span>
              {last > first && (
                <span className="mt-1 block truncate font-mono">
                  T{section.id}
                  <span className="hidden @min-[34rem]:inline">
                    {section.room && ` · ${section.room}`}
                  </span>
                </span>
              )}
            </div>
          );
        })}
      </div>
      <p className="mt-2 text-sm text-ink-muted">
        Toque em um horário livre para evitá-lo. Isso reduz a nota sem excluir
        grades.
      </p>
    </>
  );
}

/** The marked slots in words: a class may be covering them on the calendar. */
function Avoided({
  classes,
  avoid,
  onAvoid,
}: {
  classes: readonly DrawnClass[];
  avoid: WeekMask;
  onAvoid: (avoid: WeekMask) => void;
}) {
  const marked = DAY_NAMES.flatMap((name, day) =>
    DAY_BLOCKS.flatMap(({ starts }, block) =>
      isOn(avoid, day, block) ? [{ name, day, starts, block }] : [],
    ),
  );
  if (marked.length === 0) return null;
  return (
    <div className="mt-3 text-sm">
      <p className="font-medium">Você quer evitar</p>
      <ul className="mt-1 flex flex-wrap gap-2">
        {marked.map(({ name, day, starts, block }) => {
          const covering = classes.find(
            (c) => c.day === day && c.first <= block && block <= c.last,
          );
          return (
            <li key={`${day}-${block}`}>
              <button
                type="button"
                aria-label={`Deixar de evitar ${name} ${starts}`}
                onClick={() => onAvoid(toggle(avoid, day, block))}
                className="min-h-11 rounded-control border border-dashed border-mid bg-mid-soft px-3 text-mid md:min-h-9"
              >
                {name} {starts}
                {covering && ` (tem ${covering.name})`} ×
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ClassTable({ classes }: { classes: readonly DrawnClass[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-ink-muted">
          <tr>
            {["Dia", "Horário", "Disciplina", "Turma", "Local", "Docentes"].map(
              (title) => (
                <th key={title} scope="col" className="py-2 pr-3 font-medium">
                  {title}
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {classes.map(({ section, name, day, first, starts, ends }) => (
            <tr key={`${section.course}-${day}-${first}`}>
              <td className="py-2 pr-3">{DAY_NAMES[day]}</td>
              <td className="py-2 pr-3 tabular-nums">
                {starts}–{ends}
              </td>
              <td className="py-2 pr-3 font-medium">{name}</td>
              <td className="py-2 pr-3 whitespace-nowrap">
                turma {section.id}
              </td>
              <td className="py-2 pr-3">{describePlace(section)}</td>
              <td className="py-2">
                {section.professors.map(personName).join(", ")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
