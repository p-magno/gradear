import { useId, useRef, useState } from "react";
import { type OfferedCourse, titleCase } from "../../adapters/unb/offering";
import {
  NotATranscriptError,
  readTranscript,
} from "../../adapters/unb/transcript";
import type { Transcript } from "../../transcript/types";
import { plural } from "../../text/format";
import { searchCourses } from "./course-picker";
import { type Record, NO_RECORD } from "./use-transcript";

type Reading = "idle" | "reading" | "not-a-transcript" | "failed";
const CODE = /^[A-Z]{2,6}\d{3,4}$/;
const SHOWN = 6;

export function recordOf({
  courses,
  pending,
  equivalences,
}: Transcript): Record {
  const passed = new Set([
    ...courses.filter((c) => c.completed).map((c) => c.code),
    ...equivalences.map(({ fulfilled }) => fulfilled),
  ]);
  const left = pending.filter((p) => !p.enrolled && !passed.has(p.code));
  const kept = new Set([...passed, ...left.map(({ code }) => code)]);
  const named = [
    ...equivalences.map(({ fulfilled, name }) => ({ code: fulfilled, name })),
    ...pending,
    ...courses,
  ];
  return {
    passed: [...passed],
    pending: left.map(({ code }) => code),
    names: Object.fromEntries(
      named.flatMap(({ code, name }) =>
        name && kept.has(code) ? [[code, titleCase(name)]] : [],
      ),
    ),
  };
}

/** The transcript tells what is pending; the student can always correct it by hand. */
export function TranscriptPanel({
  record,
  courses,
  wanted,
  onRecord,
  onAdd,
  read = readTranscript,
}: {
  record: Record;
  courses: readonly OfferedCourse[];
  wanted: readonly string[];
  onRecord: (record: Record) => void;
  onAdd: (codes: string[]) => void;
  read?: (file: Blob) => Promise<Transcript>;
}) {
  const [reading, setReading] = useState<Reading>("idle");
  const [typed, setTyped] = useState("");
  const fileId = useId();
  const offered = new Set(courses.map(({ code }) => code));
  /** The record keeps what the transcript said, so taking a course off the passed ones brings it back. */
  const pending = record.pending.filter(
    (code) => !record.passed.includes(code),
  );
  const toAdd = pending.filter(
    (code) => offered.has(code) && !wanted.includes(code),
  );
  /** Only the last file read counts: an older reading that ends later is dropped. */
  const latest = useRef(0);
  const hasRecord = record.passed.length + record.pending.length > 0;
  /** The offering writes the accents and the numerals better than the transcript. */
  const names = new Map([
    ...Object.entries(record.names),
    ...courses.map(({ code, name }) => [code, name] as const),
  ]);
  const found = searchCourses(
    [...names].map(([code, name]) => ({ code, name })),
    typed,
  );
  const matches = found.filter(({ code }) => !record.passed.includes(code));
  const code = typed.trim().toUpperCase();
  const unknownCode =
    CODE.test(code) && !names.has(code) && !record.passed.includes(code);

  async function load(file: File | undefined) {
    if (!file) return;
    const reading = ++latest.current;
    setReading("reading");
    try {
      const transcript = await read(file);
      if (reading !== latest.current) return;
      onRecord(recordOf(transcript));
      setReading("idle");
    } catch (error) {
      if (reading !== latest.current) return;
      setReading(
        error instanceof NotATranscriptError ? "not-a-transcript" : "failed",
      );
    }
  }

  function addPassed(code: string) {
    onRecord({
      ...record,
      passed: [...record.passed, code],
    });
    setTyped("");
  }

  return (
    <div>
      <p className="mt-1 text-sm text-ink-muted">
        O PDF do histórico do SIGAA é lido aqui, no seu aparelho, e nunca é
        enviado.
      </p>
      <label
        htmlFor={fileId}
        className="mt-3 [&:has(+input:focus-visible)]:outline-2 [&:has(+input:focus-visible)]:outline-offset-2 [&:has(+input:focus-visible)]:outline-accent inline-flex min-h-11 cursor-pointer items-center rounded-control bg-accent px-3 text-sm font-semibold text-on-accent hover:bg-accent-hover md:min-h-9"
      >
        {hasRecord ? "Trocar o histórico" : "Escolher o PDF do histórico"}
      </label>
      <input
        id={fileId}
        type="file"
        accept="application/pdf"
        className="sr-only"
        onChange={(event) => load(event.target.files?.[0])}
      />
      <p role="status" className="mt-2 text-sm">
        {reading === "reading" && "Lendo o histórico…"}
      </p>
      {(reading === "not-a-transcript" || reading === "failed") && (
        <p
          role="alert"
          className="mt-2 rounded-card bg-bad-soft p-3 text-sm text-bad"
        >
          {reading === "not-a-transcript"
            ? "Esse arquivo não parece um histórico do SIGAA."
            : "Não foi possível ler esse PDF."}{" "}
          Marque abaixo as disciplinas que você já cursou.
        </p>
      )}
      {hasRecord && (
        <p className="mt-2 text-sm">
          {plural(
            record.passed.length,
            "disciplina cursada",
            "disciplinas cursadas",
          )}
          {" e "}
          {plural(
            pending.length,
            "obrigatória pendente",
            "obrigatórias pendentes",
          )}
          {pending.length > 0 &&
            `, ${toAdd.length} com turma neste período e fora da sua lista`}
          .
        </p>
      )}
      {toAdd.length > 0 && (
        <button
          type="button"
          onClick={() => onAdd(toAdd)}
          className="mt-2 min-h-11 rounded-control bg-accent px-3 text-sm font-medium text-on-accent hover:bg-accent-hover md:min-h-9"
        >
          Adicionar {plural(toAdd.length, "pendente", "pendentes")} como “Se
          couber”
        </button>
      )}
      <details className="mt-3 text-sm">
        <summary className="min-h-11 cursor-pointer py-2 md:min-h-9">
          Corrigir o que já cursei
        </summary>
        <label htmlFor={`${fileId}-passed`} className="mt-2 block font-medium">
          Busque a disciplina que já cursou
        </label>
        <input
          id={`${fileId}-passed`}
          type="search"
          autoComplete="off"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder="Cálculo 1"
          className="mt-2 min-h-11 w-full placeholder:text-ink-faint rounded-control border border-line-strong bg-surface px-3 md:min-h-9"
        />
        {typed.trim() !== "" && (
          <ul className="mt-2 divide-y divide-line rounded-control border border-line bg-surface">
            {matches.slice(0, SHOWN).map(({ code, name }) => (
              <li key={code}>
                <button
                  type="button"
                  onClick={() => addPassed(code)}
                  className="flex min-h-11 w-full items-baseline gap-2 px-3 py-2 text-left hover:bg-accent-soft"
                >
                  <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    {name}
                  </span>
                  <span className="font-mono text-xs text-ink-muted">
                    {code}
                  </span>
                </button>
              </li>
            ))}
            {matches.length > SHOWN && (
              <li className="px-3 py-2 text-xs text-ink-muted">
                Mais {matches.length - SHOWN}: escreva um pouco mais para achar.
              </li>
            )}
            {unknownCode && (
              <li>
                <button
                  type="button"
                  onClick={() => addPassed(code)}
                  className="min-h-11 w-full px-3 py-2 text-left hover:bg-accent-soft"
                >
                  Adicionar {code} às cursadas
                </button>
              </li>
            )}
            {matches.length === 0 && !unknownCode && (
              <li className="px-3 py-3 text-ink-muted">
                {found.length > 0 || record.passed.includes(code)
                  ? "Essa já está na lista."
                  : "Nenhuma com esse nome. Se for de outro departamento, digite o código, como MAT0025."}
              </li>
            )}
          </ul>
        )}
        <ul
          className="mt-3 flex flex-wrap gap-2"
          aria-label="Disciplinas cursadas"
        >
          {record.passed.map((code) => {
            const name = names.get(code) ?? code;
            const twin = record.passed.some(
              (other) => other !== code && names.get(other) === name,
            );
            return (
              <li key={code}>
                <button
                  type="button"
                  title={code}
                  aria-label={`Tirar ${name}${name === code ? "" : ` (${code})`} das cursadas`}
                  onClick={() =>
                    onRecord({
                      ...record,
                      passed: record.passed.filter((other) => other !== code),
                    })
                  }
                  className="min-h-11 rounded-full border border-line px-3 text-left text-xs md:min-h-8"
                >
                  {name}
                  {twin && ` (${code})`} ×
                </button>
              </li>
            );
          })}
        </ul>
        {record.passed.some((code) => !names.has(code)) && (
          <p className="mt-2 text-xs text-ink-muted">
            Algumas aparecem só com o código. Escolha o PDF do histórico de novo
            para ver o nome delas.
          </p>
        )}
        {hasRecord && (
          <button
            type="button"
            onClick={() => {
              latest.current += 1;
              setReading("idle");
              onRecord(NO_RECORD);
            }}
            className="mt-3 min-h-11 text-sm text-ink-muted underline md:min-h-9"
          >
            Apagar o histórico deste navegador
          </button>
        )}
      </details>
    </div>
  );
}
