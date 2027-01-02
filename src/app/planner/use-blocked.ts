import { useCallback, useSyncExternalStore } from "react";
import { DAY_BLOCKS } from "../../adapters/unb/meeting-time";
import { EMPTY_WEEK, type WeekMask, blocksIn } from "../../engine/week-mask";

/**
 * The hours marked "Não posso" stay on the device and out of the address (ADR 0069): a link shows
 * a schedule, and not when the student works. They hold from one term to the next.
 */
const KEY = "gradear.blocked";
const FULL_DAY = 2 ** DAY_BLOCKS.length - 1;

/** Only set when the storage refuses to save: the marks then last until the page reloads. */
let memory: WeekMask | null = null;
let lastRaw: string | null = null;
let lastWeek = EMPTY_WEEK;
const listeners = new Set<() => void>();

/** Anyone can edit the storage: what is not a week of marks counts as none. */
export function readBlocked(text: string | null): WeekMask {
  try {
    const data: unknown = JSON.parse(text ?? "null");
    const isDay = (day: unknown) =>
      Number.isInteger(day) && Number(day) >= 0 && Number(day) <= FULL_DAY;
    return Array.isArray(data) &&
      data.length === EMPTY_WEEK.length &&
      data.every(isDay)
      ? (data as unknown as WeekMask)
      : EMPTY_WEEK;
  } catch {
    return EMPTY_WEEK;
  }
}

/** The same text always gives the same week, so React knows nothing changed. */
function snapshot(): WeekMask {
  if (memory) return memory;
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    // Blocked storage: nothing was saved.
  }
  if (raw !== lastRaw) {
    lastRaw = raw;
    lastWeek = readBlocked(raw);
  }
  return lastWeek;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useBlocked(): [WeekMask, (next: WeekMask) => void] {
  const blocked = useSyncExternalStore(subscribe, snapshot, () => EMPTY_WEEK);
  const save = useCallback((next: WeekMask) => {
    try {
      if (blocksIn(next) === 0) localStorage.removeItem(KEY);
      else localStorage.setItem(KEY, JSON.stringify(next));
      memory = null;
    } catch {
      memory = next;
    }
    listeners.forEach((listener) => listener());
  }, []);
  return [blocked, save];
}
