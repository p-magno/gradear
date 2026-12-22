import { useCallback, useSyncExternalStore } from "react";

/** The weeks the student kept in the deck stay on the device, like the other choices (ADR 0012). */
const KEY = "gradear.kept";
const NONE: readonly string[] = [];

/** Only set when the storage refuses to save: the weeks then last until the page reloads. */
let memory: string | null = null;
let lastRaw: string | null = null;
let lastTerm = "";
let lastKeys = NONE;
const listeners = new Set<() => void>();

function raw(): string | null {
  try {
    return memory ?? localStorage.getItem(KEY);
  } catch {
    return memory;
  }
}

/** Anyone can edit the storage: what is not a list of weeks of this term is left out. */
export function readKept(text: string | null, term: string): readonly string[] {
  try {
    const data = JSON.parse(text ?? "null");
    if (data?.term !== term || !Array.isArray(data.weeks)) return NONE;
    const keys = data.weeks.filter((k: unknown) => typeof k === "string");
    return [...new Set<string>(keys)];
  } catch {
    return NONE;
  }
}

/** The same text always gives the same list, so React knows nothing changed. */
function snapshot(term: string): readonly string[] {
  const text = raw();
  if (text !== lastRaw || term !== lastTerm) {
    lastRaw = text;
    lastTerm = term;
    lastKeys = readKept(text, term);
  }
  return lastKeys;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

export function useKept(term: string) {
  const keys = useSyncExternalStore(
    subscribe,
    () => snapshot(term),
    () => NONE,
  );
  const write = useCallback(
    (next: readonly string[]) => {
      const text = JSON.stringify({ term, weeks: next });
      try {
        localStorage.setItem(KEY, text);
        memory = null;
      } catch {
        memory = text;
      }
      listeners.forEach((listener) => listener());
    },
    [term],
  );
  const keep = useCallback(
    (key: string) => {
      const now = snapshot(term);
      if (!now.includes(key)) write([...now, key]);
    },
    [term, write],
  );
  const drop = useCallback(
    (key: string) => write(snapshot(term).filter((other) => other !== key)),
    [term, write],
  );
  return { keys, keep, drop };
}
