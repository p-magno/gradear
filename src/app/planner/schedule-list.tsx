import type { PlannedSchedule } from "../../planner/plan";
import {
  describeFreeDays,
  describeWait,
  waitMinutes,
} from "../../text/week-summary";
import { type ProfessorChoices, avoidedIn } from "../../planner/professors";
import { AvoidedNotice } from "../professors/avoided-notice";
import type { Reviews } from "../../adapters/unb/reviews";
import { describeTeachers } from "../ratings/describe";
import { listOf } from "../../text/format";
import { MiniWeek } from "./mini-week";
import { Icon } from "./navigation";
import { ScoreRing } from "./score";
import { CourseIcon } from "../icons/course-icon";

export function scheduleKey({ picks }: PlannedSchedule): string {
  return picks.map(({ course, id }) => `${course}-${id}`).join("+");
}

/** More than three columns do not fit a phone. */
export const MAX_COMPARED = 3;

export interface Look {
  readonly short: string;
  readonly color: number;
}

export function colorsOf(
  looks: ReadonlyMap<string, Look>,
): Map<string, number> {
  return new Map([...looks].map(([code, { color }]) => [code, color]));
}

export function ScheduleList({
  schedules,
  names,
  looks,
  replaces = new Map(),
  selected,
  liked,
  comparing,
  reviews,
  professors = {},
  onSelect,
  onCompare,
}: {
  schedules: readonly PlannedSchedule[];
  names: ReadonlyMap<string, string>;
  looks: ReadonlyMap<string, Look>;
  /** By course of an alternative: what it stands in for, besides itself. */
  replaces?: ReadonlyMap<string, readonly string[]>;
  selected: string | null;
  liked: ReadonlySet<string>;
  comparing: readonly string[];
  /** Only when the ratings may be shown (ADR 0028). */
  reviews?: Reviews;
  /** Who the student avoids: a schedule with one of them says so. */
  professors?: ProfessorChoices;
  onSelect: (key: string) => void;
  onCompare: (key: string) => void;
}) {
  // A favourite moves to the top, but keeps its score rank everywhere.
  const ordered = schedules
    .map((schedule, index) => ({
      schedule,
      rank: index + 1,
      key: scheduleKey(schedule),
    }))
    .sort((a, b) => Number(liked.has(b.key)) - Number(liked.has(a.key)));
  const colors = colorsOf(looks);
  return (
    <ol className="divide-y divide-line" aria-label="Melhores grades">
      {ordered.map(({ schedule, rank, key }) => {
        const active = key === selected;
        return (
          <li key={key} className={active ? "rounded-card bg-accent-soft" : ""}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(key)}
              className="grid w-full grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-x-3 gap-y-2 rounded-card p-3 text-left hover:bg-tint md:grid-cols-[auto_minmax(0,1fr)_auto_auto] md:p-4"
            >
              <ScoreRing
                score={schedule.score}
                size={48}
                className="md:col-start-1 md:row-span-2 md:row-start-1"
              />
              <span className="min-w-0 md:col-start-2 md:row-start-1">
                <span className="flex flex-wrap items-baseline gap-x-2">
                  <b className="text-base font-bold">
                    Grade #{String(rank).padStart(2, "0")}
                  </b>
                  {liked.has(key) && (
                    <span className="text-xs font-semibold text-mid">
                      ★ Favorita
                    </span>
                  )}
                  {active && (
                    <span className="text-xs font-semibold text-accent">
                      Aberta
                    </span>
                  )}
                </span>
                {schedule.picks
                  .filter(({ course }) => replaces.has(course))
                  .map(({ course }) => (
                    <span key={course} className="block text-sm text-ink-muted">
                      {names.get(course) ?? course} no lugar de{" "}
                      {listOf(
                        (replaces.get(course) ?? []).map(
                          (code) => names.get(code) ?? code,
                        ),
                      )}
                    </span>
                  ))}
                <span className="block text-sm text-ink-muted">
                  {describeWait(waitMinutes(schedule.picks))} ·{" "}
                  {describeFreeDays(schedule.picks)}
                </span>
                {reviews && (
                  <span className="block text-sm text-ink-muted tabular-nums">
                    {describeTeachers(schedule.picks, reviews)}
                  </span>
                )}
                <AvoidedNotice names={avoidedIn(schedule.picks, professors)} />
              </span>
              <span className="order-last col-span-3 flex flex-wrap gap-1.5 md:order-none md:col-span-1 md:col-start-2 md:row-start-2">
                {schedule.picks.map((section) => {
                  const look = looks.get(section.course);
                  return (
                    <span
                      key={section.course}
                      title={names.get(section.course) ?? section.course}
                      className="inline-flex items-center gap-1.5 rounded-[7px] px-2 py-0.5 text-xs font-semibold"
                      style={{
                        background: `color-mix(in srgb, var(--cat-${look?.color ?? 7}) 14%, var(--surface))`,
                      }}
                    >
                      <CourseIcon
                        code={section.course}
                        color={`var(--cat-${look?.color ?? 7})`}
                        className="size-4"
                      />
                      {look?.short ?? section.course} {section.id}
                    </span>
                  );
                })}
              </span>
              <MiniWeek
                picks={schedule.picks}
                colors={colors}
                className="w-[92px] md:row-span-2 md:row-start-1 md:col-start-3 md:w-[104px]"
              />
              <Icon
                name="right"
                className="hidden size-4 text-ink-muted md:col-start-4 md:row-span-2 md:row-start-1 md:block"
              />
            </button>
            <label className="flex min-h-11 cursor-pointer items-center gap-2 px-4 text-sm text-ink-muted md:min-h-8">
              <input
                type="checkbox"
                checked={comparing.includes(key)}
                disabled={
                  !comparing.includes(key) && comparing.length >= MAX_COMPARED
                }
                onChange={() => onCompare(key)}
                className="size-4 accent-accent"
              />
              Comparar
            </label>
          </li>
        );
      })}
    </ol>
  );
}
