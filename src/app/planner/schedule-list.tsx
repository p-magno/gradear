import type { PlannedSchedule } from "../../planner/plan";
import { describeDays } from "../../text/format";
import { ScoreBadge } from "./score";

export function scheduleKey({ picks }: PlannedSchedule): string {
  return picks.map(({ course, id }) => `${course}-${id}`).join("+");
}

/** More than three columns do not fit a phone. */
export const MAX_COMPARED = 3;

export function ScheduleList({
  schedules,
  names,
  selected,
  liked,
  comparing,
  onSelect,
  onCompare,
}: {
  schedules: readonly PlannedSchedule[];
  names: ReadonlyMap<string, string>;
  selected: string | null;
  liked: ReadonlySet<string>;
  comparing: readonly string[];
  onSelect: (key: string) => void;
  onCompare: (key: string) => void;
}) {
  return (
    <ol className="space-y-3" aria-label="Melhores grades">
      {schedules.map((schedule, index) => {
        const key = scheduleKey(schedule);
        const active = key === selected;
        return (
          <li key={key}>
            <button
              type="button"
              aria-pressed={active}
              onClick={() => onSelect(key)}
              className={`w-full rounded-card border bg-surface p-4 text-left transition-colors ${active ? "border-accent ring-3 ring-accent-soft" : "border-line hover:border-line-strong"}`}
            >
              <span className="flex items-center justify-between gap-3">
                <ScoreBadge score={schedule.score} />
                <span className="text-sm text-ink-muted tabular-nums">
                  {liked.has(key) ? "★ Favorita" : `#${index + 1}`}
                </span>
              </span>
              <span className="mt-2 block text-sm text-ink-muted">
                Aulas {describeDays(schedule.picks)}
              </span>
              <span className="mt-2 block space-y-1">
                {schedule.picks.map((section) => (
                  <span key={section.course} className="block text-sm">
                    <span className="font-medium">
                      {names.get(section.course) ?? section.course}
                    </span>{" "}
                    <span className="text-ink-muted">turma {section.id}</span>
                  </span>
                ))}
              </span>
            </button>
            <label className="mt-1 flex min-h-11 items-center gap-2 px-1 text-sm text-ink-muted md:min-h-8">
              <input
                type="checkbox"
                checked={comparing.includes(key)}
                disabled={
                  !comparing.includes(key) && comparing.length >= MAX_COMPARED
                }
                onChange={() => onCompare(key)}
                className="size-4"
              />
              Comparar
            </label>
          </li>
        );
      })}
    </ol>
  );
}
