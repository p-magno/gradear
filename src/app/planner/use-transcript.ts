import { useCallback, useSyncExternalStore } from "react";

/** What is kept of the transcript, in this browser only and never in the address (ADR 0009). */
export interface Record {
  readonly passed: readonly string[];
  /** Mandatory courses the transcript lists as not passed and not being taken. */
  readonly pending: readonly string[];
}

export const NO_RECORD: Record = { passed: [], pending: [] };
const KEY = "gradear.transcript";
const CHANGED = "gradear-transcript";
const CODE = /^[A-Z]{2,6}\d{3,4}$/;

let lastText: string | null = null;
let lastRecord = NO_RECORD;

function codes(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((code) => CODE.test(String(code))))]
    : [];
}

/** Storage can be blocked (private mode, a strict browser): then nothing is kept. */
function stored(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function snapshot(): Record {
  const text = stored();
  if (text !== lastText) {
    lastText = text;
    try {
      const { passed, pending } = JSON.parse(text ?? "{}");
      lastRecord = { passed: codes(passed), pending: codes(pending) };
    } catch {
      lastRecord = NO_RECORD;
    }
  }
  return lastRecord;
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  return () => window.removeEventListener(CHANGED, onChange);
}

export function useRecord(): [Record, (record: Record) => void] {
  const record = useSyncExternalStore(subscribe, snapshot, () => NO_RECORD);
  const save = useCallback((next: Record) => {
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      return;
    }
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return [record, save];
}
