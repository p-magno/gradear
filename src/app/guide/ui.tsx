import type { ReactNode } from "react";
import { useWorkspace } from "../planner/workspace";

export const primary =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control bg-accent px-5 font-semibold text-on-accent hover:bg-accent-hover disabled:bg-tint disabled:text-ink-muted";
export const quiet =
  "inline-flex min-h-11 items-center justify-center gap-2 rounded-control border border-line bg-surface px-3 text-sm font-semibold hover:bg-tint disabled:bg-tint disabled:text-ink-muted";
export const link =
  "inline-flex min-h-11 items-center gap-1.5 rounded-control px-2 text-sm font-semibold text-accent hover:underline disabled:text-ink-muted disabled:no-underline";

const PATHS = {
  sab: '<rect x="4" y="5" width="16" height="15" rx="3"/><path d="M4 10h16M9 3.5v3M15 3.5v3M9.5 14l5 4M14.5 14l-5 4"/>',
  almoco:
    '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2.6"/><path d="M3 5v6M21 5v14"/>',
  sol: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M18.4 5.6l-1.8 1.8M7.4 16.6l-1.8 1.8"/>',
  buraco: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5V12l3 2"/>',
  uma: '<path d="M4 18c3 0 3-12 8-12s4 12 8 12"/><circle cx="4" cy="18" r="1.6"/><circle cx="20" cy="18" r="1.6"/>',
  maratona:
    '<rect x="4" y="4" width="16" height="4" rx="1.5"/><rect x="4" y="10" width="16" height="4" rx="1.5"/><rect x="4" y="16" width="16" height="4" rx="1.5"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  left: '<path d="M15 5l-7 7 7 7"/>',
  undo: '<path d="M9 7L4 12l5 5"/><path d="M4 12h10a6 6 0 0 1 0 12"/>',
  heart:
    '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.600-7 10-7 10z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  list: '<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>',
} as const;
export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-5 shrink-0 fill-none stroke-current stroke-[1.8] [stroke-linecap:round] [stroke-linejoin:round]"
      dangerouslySetInnerHTML={{ __html: PATHS[name] }}
    />
  );
}

/** The title of a screen of the path: the shell moves the focus to it. */
export function StepTitle({ children }: { children: ReactNode }) {
  const { title } = useWorkspace();
  return (
    <h2
      id="panel-title"
      ref={title}
      tabIndex={-1}
      className="text-[22px] leading-[1.15] font-bold tracking-tight md:text-[32px]"
    >
      {children}
    </h2>
  );
}

export function Kicker({ children }: { children: ReactNode }) {
  return (
    <p className="text-xs font-bold tracking-[0.08em] text-accent uppercase">
      {children}
    </p>
  );
}

/** The score on a ring, from 0 to 100. */
export function Ring({ score, size = 42 }: { score: number; size?: number }) {
  return (
    <span
      role="img"
      aria-label={`Nota ${Math.round(score)} de 100`}
      className="inline-grid shrink-0 place-items-center rounded-full font-bold tabular-nums"
      style={{
        width: size,
        height: size,
        background: `radial-gradient(closest-side, var(--surface) 76%, transparent 78%), conic-gradient(var(--accent) ${score}%, var(--tint) 0)`,
        fontSize: size * 0.34,
      }}
    >
      {Math.round(score)}
    </span>
  );
}

export function clock(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${h}h${m ? String(m).padStart(2, "0") : ""}`;
}
