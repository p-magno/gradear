import {
  type RefObject,
  useId,
  useLayoutEffect,
  useSyncExternalStore,
} from "react";
import { onResize } from "./on-resize";

/** What was already used stays on the device, one key for each hint (ADR 0068). */
const keyOf = (hint: string) => `gradear.hint.${hint}`;
const USED = "used";

/** Only for what the storage refuses to save: it then lasts until the page reloads. */
const memory = new Set<string>();
/** The hints on the screen, in the order they came: the first one not used has the turn. */
const waiting = new Map<string, string>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

function wasUsed(hint: string): boolean {
  if (memory.has(hint)) return true;
  try {
    return localStorage.getItem(keyOf(hint)) === USED;
  } catch {
    return false;
  }
}

/** The student used what the hint points to: it goes away for good on this device. */
export function markUsed(hint: string) {
  try {
    localStorage.setItem(keyOf(hint), USED);
  } catch {
    memory.add(hint);
  }
  notify();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function withTheTurn(): string | undefined {
  return [...waiting].find(([, hint]) => !wasUsed(hint))?.[0];
}

/**
 * Whether the hint was used, and whether it is its turn: only one shows at a time on the whole
 * site. `place` is in the document where the hint goes, so that one in a hidden panel, or hidden
 * on a phone, does not take the turn of one the student can see.
 */
export function useHint(hint: string, place: RefObject<Element | null>) {
  const id = useId();
  const used = useSyncExternalStore(
    subscribe,
    () => wasUsed(hint),
    () => true,
  );
  const turn = useSyncExternalStore(
    subscribe,
    () => withTheTurn() === id,
    () => false,
  );
  useLayoutEffect(() => {
    const spot = place.current;
    if (used || !spot) return;
    const stop = onResize([spot], (visible) => {
      if (visible === waiting.has(id)) return;
      if (visible) waiting.set(id, hint);
      else waiting.delete(id);
      notify();
    });
    return () => {
      stop();
      if (waiting.delete(id)) notify();
    };
  }, [id, hint, used, place]);
  return { used, turn };
}
