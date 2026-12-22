"use client";

import { useState } from "react";
import type { Section } from "../../engine/section";
import { sigaaLine, sigaaText } from "../../export/sigaa";
import {
  campusName,
  describePlace,
  describeTimes,
  listOf,
} from "../../text/format";

const BUTTON =
  "min-h-11 shrink-0 rounded-control border border-line-strong px-3 text-sm font-medium whitespace-nowrap hover:bg-surface-2 md:min-h-9";

const keyOf = ({ course, id }: Section) => `${course}-${id}`;

/** The codes and Sections to type on SIGAA, each one or all of them to copy. */
export function Codes({
  picks,
  names,
  home,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  /** The campus the student studies at; a Section elsewhere may have reserved seats. */
  home: string;
}) {
  const [message, setMessage] = useState("");
  /** What to copy by hand: one section ("course-id") or all. The text follows the schedule. */
  const [manual, setManual] = useState<string | null>(null);
  const textOf = (what: string) => {
    if (what === "all") return sigaaText(picks);
    const section = picks.find((s) => keyOf(s) === what);
    return section ? sigaaLine(section) : null;
  };
  const byHand = manual === null ? null : textOf(manual);
  async function copy(what: string, done: string) {
    const text = textOf(what) ?? "";
    try {
      await navigator.clipboard.writeText(text);
      setManual(null);
      setMessage(done);
    } catch {
      setMessage("O navegador não deixou copiar. Selecione o texto abaixo.");
      setManual(what);
    }
  }
  const elsewhere = [
    ...new Set(
      picks
        .map(({ campus }) => campus)
        .filter((c) => c !== home && c !== "unknown"),
    ),
  ];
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
        <button
          type="button"
          className="primary"
          onClick={() =>
            copy("all", `${picks.length} códigos e turmas copiados`)
          }
        >
          Copiar os {picks.length} códigos
        </button>
      </div>
      {elsewhere.length > 0 && (
        <p className="rounded-card bg-mid-soft p-3 text-sm text-mid">
          Confira as vagas reservadas: há turma de outro campus (
          {listOf(elsewhere.map(campusName))}), e o SIGAA pode reservar vagas
          para os alunos de lá.
        </p>
      )}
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
            </div>
            <button
              type="button"
              className={BUTTON}
              aria-label={`Copiar ${section.course} turma ${section.id}`}
              onClick={() => copy(keyOf(section), "Código e turma copiados")}
            >
              Copiar
            </button>
          </li>
        ))}
      </ul>
      <p role="status" className="text-sm text-ink-muted">
        {message}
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
