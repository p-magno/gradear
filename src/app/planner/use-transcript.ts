import type { Taken } from "../../questionnaire/eligible";
import { useCallback, useSyncExternalStore } from "react";

/** What is kept of the transcript, in this browser only and never in the address (ADR 0009). */
export interface Record {
  readonly taken?: readonly Taken[];
  readonly passed: readonly string[];
  /** Of those, the ones passed directly: the catalogue counts equivalents from these only. */
  readonly direct?: readonly string[];
  /** Mandatory courses the transcript lists as not passed and not being taken. */
  readonly pending: readonly string[];
  /** By code: the transcript also names courses that have no section this term. */
  readonly names: Names;
  /** "6360/2": the Curriculum the transcript names. It stays in this browser, like the rest. */
  readonly curriculum?: string;
}
/**
 * What was actually taken: the only codes an equivalent counts from (ADR 0031). Only what is
 * still passed counts, and nothing is guessed for a record that does not say.
 */
export function takenOf({ passed, direct = [] }: Record): Set<string> {
  return new Set(direct.filter((code) => passed.includes(code)));
}

/** Marked by hand as passed: it was taken. */
export function marked(record: Record, codes: readonly string[]): Record {
  return {
    ...record,
    passed: [...new Set([...record.passed, ...codes])],
    direct: [...new Set([...(record.direct ?? []), ...codes])],
  };
}

/** Taken off the passed ones: it stops counting as taken too. */
export function unmarked(record: Record, codes: ReadonlySet<string>): Record {
  const left = (code: string) => !codes.has(code);
  return {
    ...record,
    passed: record.passed.filter(left),
    direct: (record.direct ?? []).filter(left),
  };
}
export type Names = { readonly [code: string]: string };

export const NO_RECORD: Record = {
  passed: [],
  direct: [],
  pending: [],
  names: {},
};
const KEY = "gradear.transcript";
const CHANGED = "gradear-transcript";
const CODE = /^[A-Z]{2,6}\d{3,4}$/;
const CURRICULUM = /^\d{3,6}\/\d+$/;

let lastText: string | null = null;
let lastRecord = NO_RECORD;

function codes(value: unknown): string[] {
  return Array.isArray(value)
    ? [...new Set(value.filter((code) => CODE.test(String(code))))]
    : [];
}

/** A record saved by an earlier version has no names: the offering still fills most of them. */
function named(value: unknown): Names {
  return Object.fromEntries(
    Object.entries(value ?? {}).filter(
      ([code, name]) => CODE.test(code) && typeof name === "string" && name,
    ),
  );
}

/** Storage can be blocked (private mode, a strict browser): then nothing is kept. */
function stored(): string | null {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

function validCourse(item: unknown): item is Taken {
  if (!item || typeof item !== "object") return false;
  const { code, name, term, professors, status, mention } = item as Taken;
  return (
    typeof code === "string" &&
    CODE.test(code) &&
    typeof name === "string" &&
    typeof term === "string" &&
    /^\d{4}\.[12]$/.test(term) &&
    ["approved", "failed", "enrolled"].includes(status) &&
    Array.isArray(professors) &&
    professors.length > 0 &&
    professors.every((value) => typeof value === "string" && value.trim()) &&
    (mention === undefined ||
      ["SS", "MS", "MM", "MI", "II", "SR"].includes(mention))
  );
}

function snapshot(): Record {
  const text = stored();
  if (text !== lastText) {
    lastText = text;
    try {
      const { passed, direct, pending, names, taken, curriculum } = JSON.parse(
        text ?? "{}",
      );
      lastRecord = {
        passed: codes(passed),
        direct: codes(direct),
        pending: codes(pending),
        names: named(names),
        ...(Array.isArray(taken) && { taken: taken.filter(validCourse) }),
        ...(CURRICULUM.test(curriculum) && { curriculum }),
      };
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
