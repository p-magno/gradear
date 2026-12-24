"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { Footer } from "../footer";
import { SITE_NAME } from "../site";
import { brazilianDay } from "../../pwa/offline";
import type { Panel } from "./choices";
import { BrandMark } from "./brand-mark";
import { CourseIcon, drawingOf } from "../icons/course-icon";

const PATHS = {
  home: "M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10",
  courses: "M12 6Q7 3 2 5v15q5-2 10 1 5-3 10-1V5q-5-2-10 1v15",
  schedules: "M4 5h.01M4 12h.01M4 19h.01M9 5h12M9 12h12M9 19h12",
  week: "M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2ZM7 3v4m10-4v4M3 10h18m-13 5h3v2H8Z",
  compare: "M3 7h17l-4-4m5 14H4l4 4",
  priorities:
    "M3 6h5m4 0h9M3 12h11m4 0h3M3 18h3m4 0h11M8 4h4v4H8Zm6 6h4v4h-4Zm-8 6h4v4H6Z",
  upload: "M12 16V4m0 0L8 8m4-4 4 4M4 16v4h16v-4",
  history: "M6 3h8l5 5v13H5V3Zm8 0v6h5M9 13h6m-6 4h5",
  campus:
    "M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11Zm0-8a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
  equivalents: "M3 7h17l-4-4m5 14H4l4 4",
  check: "M5 12.5l4.5 4.5L19 7.5",
  tour: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18Zm3.5 5.5-2 5-5 2 2-5Z",
  moon: "M20 14.5A8 8 0 0 1 9.5 4 8.5 8.5 0 1 0 20 14.5Z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M19 5l-1.5 1.5m-11 11L5 19",
  menu: "M4 7h16M4 12h16M4 17h16",
  down: "M6 9l6 6 6-6",
  right: "M9 5l7 7-7 7",
  close: "M6 6l12 12M18 6L6 18",
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({
  name,
  className = "size-5",
}: {
  name: IconName;
  className?: string;
}) {
  return (
    <svg
      className={`${className} shrink-0`}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export const PANEL_LABELS: Record<Panel, string> = {
  start: "Já cursei",
  guide: "Achar a grade",
  ready: "Grade escolhida",
  courses: "Quero pegar",
  professors: "Docentes",
  schedules: "Grades",
  week: "Semana",
  compare: "Comparar",
  priorities: "Prioridades",
  history: "Histórico",
  campus: "Campus",
  equivalents: "Equivalências",
  degree: "Meu curso",
};

/** The five screens the shortcuts 1 to 5 open, in the order of the rail. */
export const SCREENS = [
  { panel: "courses", label: "Disciplinas", icon: "courses" },
  { panel: "schedules", label: "Grades", icon: "schedules" },
  { panel: "week", label: "Semana", icon: "week" },
  { panel: "compare", label: "Comparar", icon: "compare" },
  { panel: "priorities", label: "Pesos", icon: "priorities" },
] as const satisfies readonly { panel: Panel; label: string; icon: IconName }[];

const PATH_PANELS: readonly Panel[] = ["start", "guide", "ready"];

interface Nav {
  active: Panel;
  go: (panel: Panel) => void;
}

/** The rail on the left; on a phone, the tabs at the bottom. */
export function Rail({
  active,
  go,
  onPath,
  dark,
  onTheme,
}: Nav & {
  /** Where the first button leads: the path guide, or the first screen for who has no courses. */
  onPath: () => void;
  dark: boolean;
  onTheme: () => void;
}) {
  const onPathNow = PATH_PANELS.includes(active);
  return (
    <nav aria-label="Principal" className="rail">
      <button
        type="button"
        className="logo"
        aria-label={`${SITE_NAME}, início`}
        onClick={onPath}
      >
        <BrandMark className="size-8" />
      </button>
      <button
        type="button"
        aria-current={onPathNow ? "page" : undefined}
        onClick={onPath}
      >
        <Icon name="home" className="size-[22px]" />
        Início
      </button>
      {SCREENS.map(({ panel, label, icon }, index) => (
        <button
          key={panel}
          type="button"
          title={`${label} · ${index + 1}`}
          aria-current={active === panel ? "page" : undefined}
          onClick={() => go(panel)}
        >
          <Icon name={icon} className="size-[22px]" />
          {label}
        </button>
      ))}
      <button
        type="button"
        className="theme"
        aria-label={dark ? "Usar tema claro" : "Usar tema escuro"}
        onClick={onTheme}
      >
        <Icon name={dark ? "sun" : "moon"} className="size-[22px]" />
      </button>
    </nav>
  );
}

function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="rounded-[7px] border border-line bg-surface px-1.5 py-0.5 text-xs font-semibold">
      {children}
    </kbd>
  );
}

function MenuButton({
  icon,
  label,
  on,
  onClick,
}: {
  icon: IconName;
  label: string;
  on: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-current={on ? "page" : undefined}
      onClick={onClick}
      className="flex min-h-11 w-full items-center gap-2.5 rounded-control px-2 text-left text-sm font-semibold hover:bg-tint aria-[current=page]:bg-accent-soft aria-[current=page]:text-accent"
    >
      <Icon name={icon} className="size-[18px]" />
      {label}
    </button>
  );
}

export interface SideProps extends Nav {
  term: string;
  collectedAt: string;
  campuses: boolean;
  equivalents: boolean;
  hasChosen: boolean;
  onTour: () => void;
  open: {
    rank: number;
    sections: readonly {
      course: string;
      name: string;
      id: string;
      color: number;
    }[];
  } | null;
  onClose?: () => void;
}

/** What is inside the left panel; a phone shows the same inside a dialog. */
export function SideBody({
  active,
  go,
  term,
  collectedAt,
  campuses,
  equivalents,
  hasChosen,
  onTour,
  open,
  onClose,
}: SideProps) {
  const visit = (panel: Panel) => () => {
    go(panel);
    onClose?.();
  };
  const entries: { icon: IconName; label: string; panel: Panel }[] = [
    { icon: "history", label: "Já cursei", panel: "start" },
    { icon: "courses", label: "Quero pegar", panel: "courses" },
    { icon: "home", label: "Achar a grade", panel: "guide" },
    ...(campuses ? [{ icon: "campus", label: "Campus", panel: "campus" }] : []),
    ...(equivalents
      ? [{ icon: "equivalents", label: "Equivalências", panel: "equivalents" }]
      : []),
    ...(hasChosen
      ? [{ icon: "check", label: "Grade escolhida", panel: "ready" }]
      : []),
  ] as { icon: IconName; label: string; panel: Panel }[];
  return (
    <>
      <div className="flex-none">
        <p className="mb-1.5 px-2 text-[11px] font-extrabold tracking-widest text-ink-muted uppercase">
          Minha matrícula
        </p>
        {entries.map(({ icon, label, panel }) => (
          <MenuButton
            key={panel}
            icon={icon}
            label={label}
            on={
              active === panel ||
              (panel === "start" &&
                (active === "history" || active === "degree"))
            }
            onClick={visit(panel)}
          />
        ))}
        <MenuButton
          icon="tour"
          label="Conhecer o site"
          on={false}
          onClick={() => {
            onTour();
            onClose?.();
          }}
        />
      </div>
      {open && (
        <div className="border-t border-line pt-1.5">
          <p className="mx-2 my-1.5 text-[11px] font-extrabold tracking-widest text-ink-muted uppercase">
            Grade aberta ·{" "}
            {open.rank > 0
              ? `#${String(open.rank).padStart(2, "0")}`
              : "sua escolha"}
          </p>
          <ul>
            {open.sections.map(({ course, name, id, color }) => (
              <li
                key={course}
                className="flex min-h-9 items-start gap-2 px-2 py-1.5 text-[13px] font-semibold"
              >
                {drawingOf(course, name) ? (
                  <CourseIcon code={course} color={`var(--cat-${color})`} />
                ) : (
                  <span
                    aria-hidden
                    className="mx-[7px] mt-1 size-2.5 shrink-0 rounded-[3px]"
                    style={{ background: `var(--cat-${color})` }}
                  />
                )}
                <span className="min-w-0 flex-1 leading-snug wrap-anywhere">
                  {name}
                </span>
                <span className="rounded-[7px] bg-tint px-2 py-0.5 text-[11px] font-semibold">
                  {id}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="hidden space-y-1 px-2 text-[13px] text-ink-muted lg:block">
        <p className="flex items-center justify-between">
          Mudar de tela
          <span className="flex items-center gap-1">
            <Kbd>1</Kbd> a <Kbd>5</Kbd>
          </span>
        </p>
        <p className="flex items-center justify-between">
          Percorrer grades
          <span className="flex items-center gap-1">
            <Kbd>↑</Kbd> <Kbd>↓</Kbd>
          </span>
        </p>
      </div>
      <div className="mt-auto flex-none space-y-2 pt-3">
        <div className="overflow-hidden rounded-control border border-line bg-surface">
          <p className="flex items-center gap-2 px-3 pt-2 text-[13px] font-bold">
            <Icon name="campus" className="size-4" />
            UnB · {term}
          </p>
          <p className="px-3 pb-2 text-xs text-ink-muted">
            Dados de {brazilianDay(collectedAt) ?? "data desconhecida"}
          </p>
        </div>
        <Footer />
      </div>
    </>
  );
}

export function SidePanel(props: SideProps) {
  return (
    <aside aria-label="Menu" className="side">
      <p className="flex min-h-16 flex-none items-center justify-between text-[23px] font-extrabold tracking-[-0.065em]">
        {SITE_NAME}
        <small className="text-xs font-semibold tracking-normal text-ink-muted">
          UnB · <span>{props.term}</span>
        </small>
      </p>
      <SideBody {...props} />
    </aside>
  );
}

/** The menu of a phone: the same links of the left panel, in a dialog. */
export function MenuDialog({
  shown,
  onClose,
  ...side
}: SideProps & { shown: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const element = dialog.current;
    if (shown && !element?.open) element?.showModal();
    if (!shown && element?.open) element.close();
  }, [shown]);
  return (
    <dialog
      ref={dialog}
      aria-label="Menu"
      className="menu-dialog"
      onClose={onClose}
    >
      {shown && (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <p className="text-xl font-extrabold">{SITE_NAME}</p>
            <button
              type="button"
              aria-label="Fechar o menu"
              className="grid size-11 place-items-center rounded-control hover:bg-tint"
              onClick={() => dialog.current?.close()}
            >
              <Icon name="close" />
            </button>
          </div>
          <SideBody {...side} onClose={() => dialog.current?.close()} />
        </div>
      )}
    </dialog>
  );
}

/** The path above the title: where the student is. */
export function Crumb({ term, label }: { term: string; label: string }) {
  return (
    <p className="desktop-only flex items-center gap-2.5 text-ink-muted">
      <span>Matrícula {term}</span>
      <Icon name="right" className="size-4" />
      <b className="font-bold text-ink">{label}</b>
    </p>
  );
}
