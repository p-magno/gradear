"use client";

import { useState } from "react";
import type { Section } from "../../engine/section";
import { sigaaLine, sigaaText } from "../../export/sigaa";
import { describePlace, describeTimes } from "../../text/format";
import {
  type BaselineChanges,
  sectionBadgeFor,
} from "../../news/baseline-changes";
import { ChangesFootnote, SectionChangeBadge } from "../news/section-badge";
import { SeatsNotice } from "./seats-notice";

const BUTTON =
  "min-h-11 shrink-0 rounded-control border border-line-strong px-3 text-sm font-medium whitespace-nowrap hover:bg-surface-2 md:min-h-9";

const keyOf = ({ course, id }: Section) => `${course}-${id}`;

/** The codes and Sections to type on SIGAA, each one or all of them to copy. */
export function Codes({
  picks,
  names,
  term,
  changes,
  collectedAt,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  term: string;
  changes?: BaselineChanges;
  collectedAt?: string;
}) {
  /** How many copies worked: each one says so again, with the same words. */
  const [copies, setCopies] = useState(0);
  const hasAnyBadge =
    !!changes &&
    picks.some(
      (section) =>
        sectionBadgeFor(changes, section.course, section.id) !== null,
    );
  /** What to copy by hand: one section ("course-id") or all. The text follows the schedule. */
  const [manual, setManual] = useState<string | null>(null);
  const textOf = (what: string) => {
    if (what === "all") return sigaaText(picks);
    const section = picks.find((s) => keyOf(s) === what);
    return section ? sigaaLine(section) : null;
  };
  const byHand = manual === null ? null : textOf(manual);
  async function copy(what: string) {
    const text = textOf(what) ?? "";
    try {
      await navigator.clipboard.writeText(text);
      setManual(null);
      setCopies((before) => before + 1);
    } catch {
      setManual(what);
    }
  }
  return (
    <section
      aria-labelledby="codes-title"
      data-tour="codes"
      className="space-y-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 id="codes-title" className="text-xl font-bold">
          Códigos do SIGAA
        </h3>
        <button type="button" className="primary" onClick={() => copy("all")}>
          Copiar os {picks.length} códigos
        </button>
      </div>
      <SeatsNotice term={term} />
      <ul className="grid gap-2 md:grid-cols-2">
        {picks.map((section) => (
          <li
            key={keyOf(section)}
            className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-3"
          >
            <div className="min-w-0 text-sm">
              <b className="block">
                {section.course} · Turma {section.id}
              </b>
              <span className="block">{names.get(section.course)}</span>
              <span className="block text-ink-muted">
                {describeTimes(section)} · {describePlace(section)}
              </span>
              <SectionChangeBadge
                changes={changes}
                course={section.course}
                id={section.id}
              />
            </div>
            <button
              type="button"
              className={BUTTON}
              aria-label={`Copiar ${section.course} turma ${section.id}`}
              onClick={() => copy(keyOf(section))}
            >
              Copiar
            </button>
          </li>
        ))}
      </ul>
      <ChangesFootnote shown={hasAnyBadge} at={collectedAt} />
      <p role="status" className="text-sm text-ink-muted">
        {manual !== null
          ? "O navegador não deixou copiar. Selecione o texto abaixo."
          : copies > 0 && (
              <span
                key={copies}
                className="inline-block motion-safe:animate-[arrive_200ms_ease-out]"
              >
                Copiado! Agora é no SIGAA.
              </span>
            )}
      </p>
      {byHand !== null && (
        <textarea
          readOnly
          aria-label="Códigos para copiar"
          rows={picks.length + 1}
          value={byHand}
          onFocus={(e) => e.currentTarget.select()}
          className="w-full rounded-control border border-line-strong bg-surface p-2 text-sm"
        />
      )}
    </section>
  );
}
