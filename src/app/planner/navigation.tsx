import type { Panel } from "./choices";
import { SITE_NAME } from "../site";

const comparePath = "M3 7h17l-4-4m5 14H4l4 4";

const sections = [
  {
    id: "courses",
    label: "Disciplinas",
    path: "M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15",
  },
  {
    id: "schedules",
    label: "Grades",
    path: "M4 5h.01M4 12h.01M4 19h.01M9 5h12M9 12h12M9 19h12",
  },
  {
    id: "week",
    label: "Semana",
    path: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18m-13 5h3v2H8Z",
  },
  { id: "compare", label: "Comparar", path: comparePath },
  {
    id: "priorities",
    label: "Prioridades",
    path: "M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11M8 4h4v4H8Zm6 6h4v4h-4Zm-8 6h4v4H6Z",
  },
] as const;
const historySection = {
  id: "history",
  label: "Histórico",
  path: "M6 3h8l5 5v13H5V3Zm8 0v6h5M9 13h6m-6 4h5",
} as const;

type Item = (typeof sections)[number] | typeof historySection;
interface NavProps {
  active: Panel;
  go: (panel: Panel) => void;
}

export function Brand({ term, sample }: { term?: string; sample?: boolean }) {
  return (
    <header className="flex flex-wrap items-center gap-2 px-4 py-3 lg:gap-3 lg:px-2 lg:py-2">
      <span
        aria-hidden
        className="grid size-7 grid-cols-2 gap-0.5 rounded-lg bg-accent p-1.5 lg:size-8"
      >
        <span className="rounded-xs bg-on-accent" />
        <span className="rounded-xs bg-on-accent opacity-60" />
        <span className="rounded-xs bg-on-accent opacity-60" />
        <span className="rounded-xs bg-on-accent" />
      </span>
      <h1 className="text-xl font-bold tracking-tight lg:text-2xl">
        {SITE_NAME}
      </h1>
      {term && (
        <span className="rounded-full bg-surface-2 px-2 py-1 text-xs font-medium tabular-nums">
          {term}
        </span>
      )}
      {sample && (
        <span className="rounded-full border border-dashed border-mid bg-mid-soft px-2 py-0.5 text-xs font-medium text-mid">
          dados de exemplo
        </span>
      )}
    </header>
  );
}

export function Navigation({
  active,
  go,
  counts,
  favourites,
  term,
  sample,
}: NavProps & {
  counts: Partial<Record<Panel, number>>;
  favourites: number;
  term: string;
  sample: boolean;
}) {
  return (
    <div className="relative border-b border-line bg-surface lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:overflow-y-auto lg:border-r lg:border-b-0 lg:px-3 lg:py-5">
      <Brand term={term} sample={sample} />
      <nav aria-label="Principal" className="planner-nav lg:mt-6">
        <div className="hidden lg:block">
          {sections.map((item) => (
            <NavItem
              key={item.id}
              item={item}
              active={active}
              go={go}
              count={counts[item.id]}
            />
          ))}
        </div>
        <div className="history-link">
          <NavItem item={historySection} active={active} go={go} />
        </div>
      </nav>
      <div className="mt-auto hidden pt-8 lg:block">
        <div className="rounded-card border border-line bg-page p-3">
          <p className="flex items-center gap-2 text-sm font-semibold">
            <span className="text-lg text-mid" aria-hidden>
              ★
            </span>{" "}
            Favoritas <span className="ml-auto tabular-nums">{favourites}</span>
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            Aparecem primeiro em Grades.
          </p>
        </div>
      </div>
    </div>
  );
}

export function MobileTabs({ active, go }: NavProps) {
  return (
    <nav aria-label="Abas" className="bottom-tabs lg:hidden">
      {sections.map((item) => (
        <NavItem key={item.id} item={item} active={active} go={go} />
      ))}
    </nav>
  );
}

function NavItem({
  item: { id, label, path },
  active,
  go,
  count,
}: NavProps & { item: Item; count?: number }) {
  return (
    <div>
      {(id === "courses" || id === "priorities") && (
        <p className="mb-2 hidden px-3 text-xs font-semibold tracking-wider text-ink-faint uppercase lg:block lg:mt-5">
          {id === "courses" ? "Planejamento" : "Preferências"}
        </p>
      )}
      <button
        type="button"
        aria-label={label}
        aria-current={active === id ? "page" : undefined}
        onClick={() => go(id)}
        className="flex min-h-12 w-full flex-col items-center justify-center gap-1 rounded-control text-xs font-medium text-ink-muted hover:bg-surface-2 aria-[current=page]:bg-accent-soft aria-[current=page]:font-semibold aria-[current=page]:text-accent-hover lg:min-h-11 lg:flex-row lg:justify-start lg:gap-3 lg:px-3 lg:text-sm"
      >
        <Icon path={path} />
        {label}
        {count !== undefined && (
          <span className="ml-auto hidden text-xs tabular-nums lg:inline">
            {count.toLocaleString("pt-BR")}
          </span>
        )}
      </button>
    </div>
  );
}

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg
      className={className}
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={path} />
    </svg>
  );
}

export function CompareIcon() {
  return (
    <Icon path={comparePath} className="mr-1 inline size-4 text-accent-hover" />
  );
}
