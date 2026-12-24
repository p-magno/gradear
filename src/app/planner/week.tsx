import { type CSSProperties, type ReactNode, useState } from "react";
import { DAY_BLOCKS } from "../../adapters/unb/meeting-time";
import type { Section } from "../../engine/section";
import type { WeekMask } from "../../engine/week-mask";
import type { Look } from "./schedule-list";
import {
  DAY_NAMES,
  describePlace,
  personName,
  spansOf,
  type TimeSpan,
} from "../../text/format";
import { CourseIcon } from "../icons/course-icon";

/** On a phone a longer name takes the whole block, and the icon would cut it. */
const LONG_NAME = 20;

/** Where the evening starts; it is drawn only when there is something in it. */
const EVENING = DAY_BLOCKS.findIndex(({ starts }) => starts >= "18:00");
const COLORS = 7;

interface DrawnClass extends TimeSpan {
  readonly section: Section;
  readonly name: string;
  readonly short: string;
  readonly color: number;
}

function classesOf(
  picks: readonly Section[],
  names: ReadonlyMap<string, string>,
  looks: ReadonlyMap<string, Look>,
): DrawnClass[] {
  return picks
    .flatMap((section, i) =>
      spansOf(section.meetings).map((span) => {
        const name = names.get(section.course) ?? section.course;
        const look = looks.get(section.course);
        return {
          ...span,
          section,
          name,
          short: look?.short ?? name,
          color: look?.color ?? (i % COLORS) + 1,
        };
      }),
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

type View = "calendar" | "table" | "record";
const VIEWS: readonly (readonly [View, string])[] = [
  ["calendar", "Calendário"],
  ["table", "Tabela"],
  ["record", "Disco"],
];

export function Week({
  picks,
  names,
  looks = new Map(),
  avoid,
  onAvoid,
  record,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  looks?: ReadonlyMap<string, Look>;
  avoid: WeekMask;
  onAvoid: (avoid: WeekMask) => void;
  /** The week as a record (ADR 0033), as a third way to see it. */
  record?: ReactNode;
}) {
  const [view, setView] = useState<View>("calendar");
  const classes = classesOf(picks, names, looks);
  return (
    <div>
      <div
        role="group"
        aria-label="Como ver a semana"
        className="mb-3 inline-flex rounded-control bg-tint p-[3px]"
      >
        {VIEWS.filter(([id]) => id !== "record" || record).map(
          ([id, label]) => (
            <button
              key={id}
              type="button"
              data-tour={id === "record" ? "disc" : undefined}
              aria-pressed={view === id}
              onClick={() => setView(id)}
              className="min-h-11 rounded-[9px] px-3.5 text-[13px] font-bold text-ink-muted aria-pressed:bg-surface aria-pressed:text-accent aria-pressed:shadow-sm md:min-h-9"
            >
              {label}
            </button>
          ),
        )}
      </div>
      {view === "table" && <ClassTable classes={classes} />}
      {view === "record" && record}
      {view === "calendar" && (
        <Calendar classes={classes} avoid={avoid} onAvoid={onAvoid} />
      )}
      {view !== "record" && (
        <Avoided classes={classes} avoid={avoid} onAvoid={onAvoid} />
      )}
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
        className="@container grid gap-0.5 text-xs [--axis:1.8rem] md:gap-1 md:[--axis:2.6rem]"
        style={{
          gridTemplateColumns: "var(--axis) repeat(6, minmax(0, 1fr))",
          gridTemplateRows: `1.75rem repeat(${blocks.length}, 2.75rem)`,
        }}
      >
        <div />
        {DAY_NAMES.map((day) => (
          <div key={day} className="grid place-items-center font-bold">
            <abbr title={day} className="no-underline">
              {day.slice(0, 3)}
            </abbr>
          </div>
        ))}
        {blocks.map(({ starts }, block) => (
          <div
            key={starts}
            className="px-0.5 pt-1 text-right text-[11px] text-ink-muted tabular-nums md:text-xs"
            style={{ gridColumn: 1, gridRow: block + 2 }}
          >
            {starts.replace(/^0/, "")}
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
                className={`rounded-[7px] focus-visible:z-10 focus-visible:-outline-offset-2 ${
                  avoided
                    ? "border border-dashed border-mid bg-mid-soft font-medium text-mid"
                    : "bg-surface-2 text-transparent hover:bg-mid-soft hover:text-mid focus-visible:text-mid"
                }`}
              >
                evitar
              </button>
            );
          }),
        )}
        {DAY_NAMES.map((_, day) =>
          classes.some((c) => c.day === day) ? null : (
            <div
              key={`free-${day}`}
              aria-hidden
              className="pointer-events-none z-[1] grid place-items-center rounded-[7px] text-xs font-semibold text-ink-muted"
              style={{
                gridColumn: day + 2,
                gridRow: `2 / ${blocks.length + 2}`,
                background:
                  "repeating-linear-gradient(135deg, transparent 0 6px, var(--tint) 6px 8px)",
              }}
            >
              Livre
            </div>
          ),
        )}
        {classes.map(({ section, name, short, color, ...span }) => {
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
              className={`meeting flex flex-col items-center justify-center overflow-hidden px-0.5 text-center leading-tight ${unwanted ? "border-2 border-dashed border-mid-soft" : ""}`}
            >
              {last > first && short.length <= LONG_NAME && (
                <CourseIcon
                  code={section.course}
                  color={`var(--cat-${color})`}
                  className="mb-0.5 size-5 @min-[34rem]:size-7"
                />
              )}
              <span className="text-[9.5px] font-bold tracking-[-0.06em] [overflow-wrap:break-word] @min-[34rem]:line-clamp-2 @min-[34rem]:text-sm @min-[34rem]:tracking-normal">
                {short}
              </span>
              {last > first && (
                <span className="mt-0.5 block truncate text-[10px] font-medium @min-[34rem]:text-xs">
                  T. {section.id}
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
