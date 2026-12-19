import { useId, useRef, useState } from "react";
import type { OfferedCourse } from "../../adapters/unb/offering";
import {
  NotATranscriptError,
  readTranscript,
} from "../../adapters/unb/transcript";
import type { Transcript } from "../../transcript/types";
import { plural } from "../../text/format";
import { type Record, NO_RECORD } from "./use-transcript";

type Reading = "idle" | "reading" | "not-a-transcript" | "failed";
const CODE = /^[A-Z]{2,6}\d{3,4}$/;

export function recordOf({
  courses,
  pending,
  equivalences,
}: Transcript): Record {
  const passed = new Set([
    ...courses.filter((c) => c.completed).map((c) => c.code),
    ...equivalences.map(({ fulfilled }) => fulfilled),
  ]);
  return {
    passed: [...passed],
    pending: pending
      .filter((p) => !p.enrolled && !passed.has(p.code))
      .map((p) => p.code),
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
  const toAdd = record.pending.filter(
    (code) =>
      offered.has(code) &&
      !wanted.includes(code) &&
      !record.passed.includes(code),
  );
  /** Only the last file read counts: an older reading that ends later is dropped. */
  const latest = useRef(0);
  const hasRecord = record.passed.length + record.pending.length > 0;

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

  function addPassed() {
    const code = typed.trim().toUpperCase();
    if (!CODE.test(code) || record.passed.includes(code)) return;
    onRecord({ ...record, passed: [...record.passed, code] });
    setTyped("");
  }

  return (
    <section aria-labelledby={`${fileId}-title`}>
      <h2 id={`${fileId}-title`} className="sr-only">
        Seu histórico
      </h2>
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
          Digite abaixo as disciplinas que você já cursou.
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
            record.pending.length,
            "obrigatória pendente",
            "obrigatórias pendentes",
          )}
          {record.pending.length > 0 &&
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
        <div className="mt-2 flex gap-2">
          <label className="sr-only" htmlFor={`${fileId}-code`}>
            Código da disciplina cursada
          </label>
          <input
            id={`${fileId}-code`}
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            onKeyDown={(event) => event.key === "Enter" && addPassed()}
            placeholder="FGA0146"
            className="min-h-11 min-w-0 flex-1 placeholder:text-ink-faint rounded-control border border-line-strong bg-surface px-3 font-mono md:min-h-9"
          />
          <button
            type="button"
            onClick={addPassed}
            className="min-h-11 rounded-control border border-line-strong px-3 md:min-h-9"
          >
            Já cursei
          </button>
        </div>
        <ul
          className="mt-2 flex flex-wrap gap-2"
          aria-label="Disciplinas cursadas"
        >
          {record.passed.map((code) => (
            <li key={code}>
              <button
                type="button"
                aria-label={`Tirar ${code} das cursadas`}
                onClick={() =>
                  onRecord({
                    ...record,
                    passed: record.passed.filter((other) => other !== code),
                  })
                }
                className="min-h-11 rounded-full border border-line px-3 font-mono text-xs md:min-h-8"
              >
                {code} ×
              </button>
            </li>
          ))}
        </ul>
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
    </section>
  );
}
