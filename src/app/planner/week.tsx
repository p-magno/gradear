import { type ReactNode, useRef, useState } from "react";
import type { Section } from "../../engine/section";
import type { WeekMask } from "../../engine/week-mask";
import {
  DAY_NAMES,
  describePlace,
  personName,
  spansOf,
} from "../../text/format";
import { Calendar, focusSlot } from "./calendar";
import { MarkedHours } from "./marked-hours";
import type { DrawnClass, OnMark } from "./marks";
import type { Look } from "./schedule-list";

const COLORS = 7;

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
  blocked,
  onMark,
  record,
  children,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  looks?: ReadonlyMap<string, Look>;
  /** The hours marked "Evitar", which only lower the score, and "Não posso" (ADR 0069). */
  avoid: WeekMask;
  blocked: WeekMask;
  onMark: OnMark;
  /** The week as a record (ADR 0033), as a third way to see it. */
  record?: ReactNode;
  /** What the marks did: right under the calendar, and under the other ways to see the week. */
  children?: ReactNode;
}) {
  const [view, setView] = useState<View>("calendar");
  const classes = classesOf(picks, names, looks);
  const grid = useRef<HTMLDivElement>(null);
  const active = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const marks = { classes, avoid, blocked, onMark };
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
              ref={view === id ? active : undefined}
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
        <Calendar {...marks} grid={grid}>
          {children}
        </Calendar>
      )}
      {view !== "calendar" && children}
      {view !== "record" && (
        <div ref={list}>
          <MarkedHours
            {...marks}
            onGone={({ day, first }, index) => {
              if (grid.current) return focusSlot(grid, { day, block: first });
              const buttons = list.current?.querySelectorAll("button");
              (
                buttons?.[index] ??
                buttons?.[index - 1] ??
                active.current
              )?.focus();
            }}
          />
        </div>
      )}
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
