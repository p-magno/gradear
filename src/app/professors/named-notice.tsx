"use client";

import { useEffect, useRef, useState } from "react";
import type { Section } from "../../engine/section";
import { sectionKey } from "../../guide/next-question";
import { listOf, personName } from "../../text/format";

/** The Sections seen without a Professor in "Grade escolhida", on the device only: another one starts over. */
const KEY = "gradear.unnamed";

function readUnnamed(term: string): readonly string[] {
  try {
    const data = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (data?.term !== term || !Array.isArray(data.sections)) return [];
    return data.sections.filter((key: unknown) => typeof key === "string");
  } catch {
    return [];
  }
}

function writeUnnamed(term: string, sections: readonly string[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ term, sections }));
  } catch {
    // Blocked storage: the student sees the name in the schedule, without the notice.
  }
}

/** A Section chosen without a Professor got one in a later offering (ADR 0053). */
export function NamedNotice({
  picks,
  names,
  term,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  term: string;
}) {
  const [waiting, setWaiting] = useState(() => readUnnamed(term));
  const region = useRef<HTMLDivElement>(null);
  const open = picks
    .filter(({ professors }) => professors.length === 0)
    .map(sectionKey)
    .join();
  useEffect(() => {
    if (!open) return;
    const known = readUnnamed(term);
    writeUnnamed(term, [...new Set([...known, ...open.split(",")])]);
  }, [open, term]);
  const named = picks.filter(
    (section) =>
      section.professors.length > 0 && waiting.includes(sectionKey(section)),
  );
  function read() {
    const told = named.map(sectionKey);
    const left = readUnnamed(term).filter((key) => !told.includes(key));
    writeUnnamed(term, left);
    setWaiting(left);
    // The button leaves with the notice, and the keyboard would go back to the top of the page.
    region.current?.focus({ preventScroll: true });
  }
  return (
    // Always there, so that the focus has where to go when the notice leaves.
    <div
      ref={region}
      role="status"
      tabIndex={-1}
      className={
        named.length === 0
          ? "sr-only"
          : "flex flex-wrap items-center justify-between gap-3 rounded-card bg-accent-soft p-3 text-sm"
      }
    >
      {named.length > 0 && (
        <>
          <ul>
            {named.map((section) => (
              <li key={sectionKey(section)}>
                {names.get(section.course) ?? section.course}, turma{" "}
                {section.id}, agora tem docente:{" "}
                {listOf(section.professors.map(personName))}.
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={read}
            className="min-h-11 rounded-control border border-line-strong bg-surface px-3 font-semibold hover:bg-tint"
          >
            Entendi
          </button>
        </>
      )}
    </div>
  );
}
