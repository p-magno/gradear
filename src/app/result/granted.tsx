"use client";

import { useState } from "react";
import type { Section } from "../../engine/section";

/** After each result: mark what was granted, and the rest is searched again around it. */
export function Granted({
  picks,
  names,
  pinned,
  onKeep,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  pinned: Readonly<Record<string, string>>;
  onKeep: (courses: ReadonlySet<string>) => void;
}) {
  const [granted, setGranted] = useState<ReadonlySet<string>>(
    () =>
      new Set(
        picks
          .filter(({ course, id }) => pinned[course] === id)
          .map(({ course }) => course),
      ),
  );
  function toggle(course: string) {
    const next = new Set(granted);
    if (!next.delete(course)) next.add(course);
    setGranted(next);
  }
  return (
    <section aria-labelledby="granted-title" className="space-y-3">
      <h3 id="granted-title" className="text-xl font-bold">
        Saiu o resultado?
      </h3>
      <p className="text-sm text-ink-muted">
        Marque as turmas deferidas. Elas ficam fixas, e o Gradear monta o resto
        em volta delas para a rematrícula ou a matrícula extraordinária.
      </p>
      <ul className="grid gap-2 md:grid-cols-2">
        {picks.map(({ course, id }) => (
          <li key={course}>
            <label className="flex min-h-11 items-center gap-3 rounded-card border border-line bg-surface p-3 text-sm">
              <input
                type="checkbox"
                checked={granted.has(course)}
                onChange={() => toggle(course)}
                className="size-5 shrink-0 accent-accent"
              />
              <span>
                <b className="block">{names.get(course) ?? course}</b>{" "}
                <span className="text-ink-muted">Turma {id} deferida</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="primary"
        disabled={granted.size === 0}
        onClick={() => onKeep(granted)}
      >
        Montar o resto da grade
      </button>
    </section>
  );
}
