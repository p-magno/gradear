import type { Panel } from "../planner/choices";
import { Icon } from "../planner/navigation";
import { useWorkspace } from "../planner/workspace";

const STOPS: readonly {
  readonly label: string;
  readonly to: Panel;
  readonly panels: readonly Panel[];
}[] = [
  { label: "Já cursei", to: "start", panels: ["start", "degree", "history"] },
  {
    label: "Quero pegar",
    to: "courses",
    panels: ["courses", "campus", "equivalents", "professors"],
  },
  { label: "Achar a grade", to: "guide", panels: ["guide", "schedules"] },
  { label: "Levar ao SIGAA", to: "ready", panels: ["ready"] },
];

/** The four stops of an enrollment (ADR 0043): where the student is, and the way back or ahead. */
export function Stepper() {
  const { panel, go, record, choices, open } = useWorkspace();
  const now = STOPS.findIndex(({ panels }) => panels.includes(panel));
  const chosen = choices.wanted.length > 0;
  const done = [
    record.passed.length > 0 || record.pending.length > 0,
    chosen,
    choices.selected !== null,
    false,
  ];
  const reachable = [true, true, chosen, chosen && !!open];
  return (
    <nav aria-label="Passos da matrícula">
      <ol className="flex items-center gap-1 text-xs font-semibold md:gap-2 md:text-[13px]">
        {STOPS.map(({ label, to }, i) => (
          <li
            key={label}
            className={`flex min-w-0 items-center gap-1 md:gap-2 ${i === now ? "flex-none" : "md:flex-none"}`}
          >
            {i > 0 && (
              <span aria-hidden className="h-0.5 w-1.5 bg-line-strong md:w-6" />
            )}
            <button
              type="button"
              aria-current={i === now ? "step" : undefined}
              disabled={!reachable[i] || to === panel}
              onClick={() => go(to)}
              className={`flex min-h-11 min-w-11 items-center justify-center gap-1.5 rounded-control px-1 md:px-2 ${
                i === now
                  ? "text-accent"
                  : "text-ink-muted enabled:hover:bg-tint"
              }`}
            >
              <span
                className={`grid size-6 shrink-0 place-items-center rounded-full text-xs font-bold ${
                  i === now
                    ? "bg-accent text-on-accent"
                    : done[i]
                      ? "bg-accent-soft text-accent"
                      : "bg-tint"
                }`}
              >
                {done[i] && i !== now ? (
                  <Icon name="check" className="size-3.5" />
                ) : (
                  i + 1
                )}
              </span>
              <span className={i === now ? "" : "max-md:sr-only"}>
                {label}
                {done[i] && i !== now && (
                  <span className="sr-only"> (feito)</span>
                )}
              </span>
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
