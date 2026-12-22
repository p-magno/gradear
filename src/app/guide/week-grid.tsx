import type { Section } from "../../engine/section";
import { spansOf } from "../../text/format";
import { narrowNames, widthOf } from "../../text/short-name";
import { CourseIcon } from "../icons/course-icon";

const FIRST = 8 * 60;
const DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const toMinutes = (clock: string) => {
  const [h, m] = clock.split(":").map(Number);
  return h * 60 + m;
};

/** One class on the week, in minutes from midnight. */
export interface GridEvent {
  readonly key: string;
  readonly day: number;
  readonly from: number;
  readonly to: number;
  readonly label: string;
  /** The course whose icon goes on the block. */
  readonly course?: string;
  readonly sub?: string;
  /** A CSS color; grey for what is already settled. */
  readonly color: string;
  readonly outline?: boolean;
  readonly description: string;
  readonly onPick?: () => void;
}

/** The name has to fit its column without breaking a word: the font follows the longest word, down to 10 px. */
function fitFont(label: string): string {
  const longest = Math.max(...label.split(/\s+/).map((word) => word.length));
  return `clamp(10px, ${(100 / (longest * 0.6)).toFixed(1)}cqw, 13px)`;
}

/** The same on a card, down to 9 px, by the real width of the words and without the padding. */
function fitCard(label: string): string {
  const widest = Math.max(...label.split(/[\s-]+/).map(widthOf));
  return `clamp(9px, calc((100cqw - 9px) / ${(widest * 1.03).toFixed(2)}), 11px)`;
}

/** Below this many minutes the block only fits the name and the section. */
const ROOM_FOR_ICON = 100;
/** A longer name takes the whole block. */
const LONG_NAME = 20;
/** With lower hours, only a name of one or two short lines leaves room for the icon. */
const SHORT_NAME = 11;

export const SETTLED = "var(--same)";

/** The classes of a Section as drawn blocks. */
export function spansOfSection(section: Section) {
  return spansOf(section.meetings).map(({ day, starts, ends }) => ({
    day,
    from: toMinutes(starts),
    to: toMinutes(ends),
  }));
}

/**
 * The week from 8h to `end`: a column per day, the hours on the left. Days nobody can have
 * a class are hatched and say "Livre".
 */
export function WeekGrid({
  events,
  end,
  free = [],
  label,
  short = false,
}: {
  events: readonly GridEvent[];
  end: number;
  free?: readonly number[];
  label: string;
  /** Lower hours, so that the whole week fits beside what is said of it. */
  short?: boolean;
}) {
  const hours = (end - FIRST) / 60;
  const narrow = short ? narrowNames(events.map((e) => e.label)) : null;
  const nameOf = (label: string) => narrow?.get(label) ?? label;
  const ticks = Array.from(
    { length: Math.ceil(hours / 2) },
    (_, i) => 8 + i * 2,
  );
  return (
    <div
      role="group"
      aria-label={label}
      className={`grid grid-cols-[1.6rem_repeat(6,minmax(0,1fr))] gap-x-0.5 text-xs md:grid-cols-[2.4rem_repeat(6,minmax(0,1fr))] md:gap-x-1 md:text-[13px] ${short ? "[--ph:46px] md:[--ph:40px]" : "[--ph:52px] md:[--ph:50px]"}`}
    >
      <span />
      {DAYS.map((day) => (
        <b key={day} className="pb-1 text-center text-ink-muted">
          {day}
        </b>
      ))}
      <div
        aria-hidden
        className="relative text-ink-muted"
        style={{ height: `calc(var(--ph) * ${hours})` }}
      >
        {ticks.map((hour) => (
          <span
            key={hour}
            className="absolute right-1 -translate-y-1/2 text-[11px] first:translate-y-0"
            style={{ top: `calc(var(--ph) * ${hour - 8})` }}
          >
            {hour}h
          </span>
        ))}
      </div>
      {DAYS.map((day, d) => (
        <div
          key={day}
          className="relative rounded-md bg-surface-2 [container-type:inline-size]"
          style={{ height: `calc(var(--ph) * ${hours})` }}
        >
          {free.includes(d) && (
            <span className="absolute inset-0 grid place-items-center rounded-md bg-[repeating-linear-gradient(135deg,var(--surface-2)_0_6px,var(--tint)_6px_8px)] text-[11px] font-semibold text-ink-muted md:text-xs">
              Livre
            </span>
          )}
          {events
            .filter((e) => e.day === d)
            .map((e) => {
              const style = {
                "--c": e.color,
                top: `calc(var(--ph) * ${(e.from - FIRST) / 60} + 1px)`,
                height: `calc(var(--ph) * ${(e.to - e.from) / 60} - 2px)`,
                background: "color-mix(in srgb, var(--c) 15%, var(--surface))",
                boxShadow: e.outline
                  ? "inset 0 0 0 2px var(--c)"
                  : "inset 0 0 0 1px color-mix(in srgb, var(--c) 55%, transparent)",
              } as const;
              const body = (
                <>
                  {e.course &&
                    e.to - e.from >= ROOM_FOR_ICON &&
                    e.label.length <= (short ? SHORT_NAME : LONG_NAME) && (
                      <CourseIcon
                        code={e.course}
                        color={e.color}
                        className={`mx-auto mb-0.5 ${short ? "size-4" : "size-5"}`}
                      />
                    )}
                  <span
                    // Linux rounds small letters to whole pixels, and a word gets wider than it was measured.
                    className="block leading-[1.1] font-semibold tracking-tight [text-rendering:geometricPrecision]"
                    style={{
                      fontSize: short
                        ? fitCard(nameOf(e.label))
                        : fitFont(e.label),
                    }}
                  >
                    {nameOf(e.label)}
                  </span>
                  {e.sub && (
                    <span
                      className={`block text-[10px] font-semibold ${short ? "" : "md:text-xs"}`}
                    >
                      {e.sub}
                    </span>
                  )}
                </>
              );
              const base =
                "absolute inset-x-0 overflow-hidden rounded-md px-px py-0.5 text-center text-ink [overflow-wrap:anywhere] md:px-1 md:py-1";
              return e.onPick ? (
                <button
                  key={e.key}
                  type="button"
                  onClick={e.onPick}
                  title={e.description}
                  aria-label={e.description}
                  className={`${base} cursor-pointer hover:brightness-95`}
                  style={style}
                >
                  {body}
                </button>
              ) : (
                <div
                  key={e.key}
                  title={e.description}
                  role="img"
                  aria-label={e.description}
                  className={base}
                  style={style}
                >
                  {body}
                </div>
              );
            })}
        </div>
      ))}
    </div>
  );
}

/** The week in thirty small cells, one color per course. */
export function MiniWeek({
  picks,
  colorOf,
  label,
}: {
  picks: readonly Section[];
  colorOf: (course: string) => string;
  label: string;
}) {
  const spans = picks.flatMap((section) =>
    spansOfSection(section).map((span) => ({
      ...span,
      course: section.course,
    })),
  );
  const rows = Array.from({ length: 5 }, (_, i) => FIRST + i * 120);
  return (
    <div
      role="img"
      aria-label={label}
      className="grid grid-cols-6 gap-1 text-[11px] text-ink-muted"
    >
      {DAYS.map((d) => (
        <span key={d} className="text-center">
          {d[0]}
        </span>
      ))}
      {rows.flatMap((from) =>
        DAYS.map((d, day) => {
          const hit = spans.find(
            (s) => s.day === day && s.from < from + 120 && s.to > from,
          );
          return (
            <i
              key={`${from}-${d}`}
              className="h-3.5 rounded-sm bg-surface-2 md:h-4"
              style={
                hit
                  ? {
                      background: `color-mix(in srgb, ${colorOf(hit.course)} 55%, var(--surface))`,
                    }
                  : undefined
              }
            />
          );
        }),
      )}
    </div>
  );
}
