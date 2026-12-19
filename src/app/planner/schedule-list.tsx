import type { PlannedSchedule } from "../../planner/plan";
import { describeDays } from "../../text/format";
import { ScoreBadge } from "./score";

export function scheduleKey({ picks }: PlannedSchedule): string {
  return picks.map(({ course, id }) => `${course}-${id}`).join("+");
}

export function ScheduleList({
  schedules,
  names,
  selected,
  liked,
  onSelect,
}: {
  schedules: readonly PlannedSchedule[];
  names: ReadonlyMap<string, string>;
  selected: string | null;
  liked: ReadonlySet<string>;
  onSelect: (key: string) => void;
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
          </li>
        );
      })}
    </ol>
  );
}
