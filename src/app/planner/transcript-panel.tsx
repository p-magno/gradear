import { useId, useRef, useState } from "react";
import { type OfferedCourse, titleCase } from "../../adapters/unb/offering";
import {
  NotATranscriptError,
  readTranscript,
} from "../../adapters/unb/transcript";
import { clearDraft } from "../../questionnaire/draft";
import type { Transcript } from "../../transcript/types";
import { curriculumCodeIn } from "../../curriculum/read";
import { plural } from "../../text/format";
import { clearSeen } from "../news/seen";
import { searchCourses } from "./course-picker";
import { type Record, NO_RECORD, marked, unmarked } from "./use-transcript";

type Reading = "idle" | "reading" | "not-a-transcript" | "failed";
const CODE = /^[A-Z]{2,6}\d{3,4}$/;
const SHOWN = 6;

export function recordOf({
  courses,
  pending,
  equivalences,
  curriculum,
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
  const taken = courses.flatMap(
    ({ code, name, term, status, professors, mention }) =>
      professors?.length &&
      (status === "approved" || status === "failed" || status === "enrolled")
        ? [{ code, name, term, status, professors, mention }]
        : [],
  );
  const code = curriculumCodeIn(curriculum);
  return {
    ...(code && { curriculum: code }),
    ...(taken.length && { taken }),
    passed: [...passed],
    direct: [...new Set(courses.filter((c) => c.completed).map((c) => c.code))],
    pending: left.map(({ code }) => code),
    names: Object.fromEntries(
      named.flatMap(({ code, name }) =>
        name && kept.has(code) ? [[code, titleCase(name)]] : [],
      ),
    ),
  };
}

/** Reads the PDF in the browser; only the last file read counts. */
export function useTranscriptFile(
  onRecord: (record: Record) => void,
  read: (file: Blob) => Promise<Transcript> = readTranscript,
) {
  const [reading, setReading] = useState<Reading>("idle");
  /** Only the last file read counts: an older reading that ends later is dropped. */
  const latest = useRef(0);

  async function load(file: File | undefined) {
    if (!file) return;
    const current = ++latest.current;
    setReading("reading");
    try {
      const transcript = await read(file);
      if (current !== latest.current) return;
      onRecord(recordOf(transcript));
      setReading("idle");
    } catch (error) {
      if (current !== latest.current) return;
      setReading(
        error instanceof NotATranscriptError ? "not-a-transcript" : "failed",
      );
    }
  }
  function forget() {
    latest.current += 1;
    setReading("idle");
    // Before the record: what is still on the list is written down again without what was left.
    clearSeen();
    onRecord(NO_RECORD);
    // Whoever leaves a shared device should not leave a comment there (ADR 0059).
    clearDraft();
  }
  return { reading, load, forget };
}

/** What went wrong with the file, or the wait for it. */
export function ReadingStatus({ reading }: { reading: Reading }) {
  return (
    <>
      <p role="status" className="text-sm empty:sr-only">
        {reading === "reading" && "Lendo o histórico…"}
      </p>
      {(reading === "not-a-transcript" || reading === "failed") && (
        <p
          role="alert"
          className="rounded-card bg-bad-soft p-3 text-sm text-bad"
        >
          {reading === "not-a-transcript"
            ? "Esse arquivo não parece um histórico do SIGAA."
            : "Não foi possível ler esse PDF."}{" "}
          Marque abaixo as disciplinas que você já cursou.
        </p>
      )}
    </>
  );
}

/** The file field, drawn as a button that the keyboard reaches. */
export function PdfButton({
  label,
  primary,
  onFile,
}: {
  label: string;
  primary: boolean;
  onFile: (file: File | undefined) => void;
}) {
  const id = useId();
  return (
    <>
      <label
        htmlFor={id}
        className={`[&:has(+input:focus-visible)]:outline-2 [&:has(+input:focus-visible)]:outline-offset-2 [&:has(+input:focus-visible)]:outline-accent inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-control px-4 text-sm font-semibold ${primary ? "bg-accent text-on-accent hover:bg-accent-hover" : "border border-line bg-surface hover:bg-tint"}`}
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="size-5 fill-none stroke-current stroke-2"
        >
          <path d="M12 16V4m0 0-4 4m4-4 4 4M4 15v4h16v-4" />
        </svg>
        {label}
      </label>
      <input
        id={id}
        type="file"
        accept="application/pdf"
        className="sr-only"
        onChange={(event) => onFile(event.target.files?.[0])}
      />
    </>
  );
}

function Row({
  name,
  code,
  turmas,
  action,
  label,
  onAction,
}: {
  name: string;
  code: string;
  turmas?: number;
  action: string;
  label: string;
  onAction: () => void;
}) {
  return (
    <li className="flex items-center gap-3 border-b border-line py-2">
      <span className="min-w-0 flex-1">
        <span className="block text-[15px] font-semibold [overflow-wrap:anywhere]">
          {name}
        </span>
        <span className="block text-sm text-ink-muted">
          {code}
          {turmas !== undefined && ` · ${plural(turmas, "turma", "turmas")}`}
        </span>
      </span>
      <button
        type="button"
        aria-label={label}
        onClick={onAction}
        className="min-h-11 shrink-0 rounded-control bg-tint px-3 text-xs font-bold"
      >
        {action}
      </button>
    </li>
  );
}

/** The transcript tells what is pending; the student can always correct it by hand. */
export function TranscriptPanel({
  record,
  courses,
  wanted,
  term,
  onRecord,
  onAdd,
  onCampus,
  onDegree,
  onSearch,
  read,
}: {
  record: Record;
  courses: readonly OfferedCourse[];
  wanted: readonly string[];
  /** The term of the offering, as "2027.1". */
  term?: string;
  onRecord: (record: Record) => void;
  onAdd: (codes: string[]) => void;
  onCampus?: () => void;
  /** Opens "Meu curso". */
  onDegree?: () => void;
  onSearch?: () => void;
  read?: (file: Blob) => Promise<Transcript>;
}) {
  const { reading, load, forget } = useTranscriptFile(onRecord, read);
  const [typed, setTyped] = useState("");
  const searchId = useId();
  const offered = new Map(courses.map((course) => [course.code, course]));
  /** The record keeps what the transcript said, so taking a course off the passed ones brings it back. */
  const pending = record.pending.filter(
    (code) => !record.passed.includes(code),
  );
  const toAdd = pending.filter(
    (code) => offered.has(code) && !wanted.includes(code),
  );
  /** What the student may still take this term: pending by the transcript, or already in the list. */
  const open = [
    ...new Set([
      ...pending.filter((code) => offered.has(code)),
      ...wanted.filter(
        (code) => offered.has(code) && !record.passed.includes(code),
      ),
    ]),
  ];
  const hasRecord =
    record.passed.length + record.pending.length > 0 || !!record.taken?.length;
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

  function addPassed(code: string) {
    onRecord(marked(record, [code]));
    setTyped("");
  }
  const nameOf = (code: string) => names.get(code) ?? code;
  /** " (CODE)" when another course of the list has the same name. */
  const repeated = (code: string, list: readonly string[]) =>
    list.some((other) => other !== code && nameOf(other) === nameOf(code))
      ? ` (${code})`
      : "";

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-bold tracking-wider text-accent uppercase">
          {hasRecord ? "Neste navegador" : "Ainda sem histórico"}
        </p>
        <p className="mt-1 text-sm text-ink-muted">
          O PDF do histórico do SIGAA é lido aqui, no seu aparelho, e nunca é
          enviado. Corrija as disciplinas tocando em cada uma.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <PdfButton
          label={hasRecord ? "Trocar o PDF" : "Abrir PDF"}
          primary={false}
          onFile={load}
        />
        {onDegree && (
          <button
            type="button"
            className="min-h-11 rounded-control border border-line bg-surface px-4 text-sm font-semibold hover:bg-tint"
            onClick={onDegree}
          >
            {record.curriculum
              ? `Meu curso (${record.curriculum})`
              : "Meu curso"}
          </button>
        )}
        {onCampus && (
          <button type="button" className="primary" onClick={onCampus}>
            Escolher campus →
          </button>
        )}
      </div>
      <ReadingStatus reading={reading} />
      {hasRecord && (
        <p className="text-sm">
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
            `, ${toAdd.length} com turma ${term ? `em ${term}` : "neste período"} e fora da sua lista`}
          .
        </p>
      )}
      {toAdd.length > 0 && (
        <button type="button" onClick={() => onAdd(toAdd)} className="primary">
          Adicionar {plural(toAdd.length, "pendente", "pendentes")} como “Se
          couber”
        </button>
      )}
      <div className="grid gap-x-6 gap-y-4 md:grid-cols-2">
        <div>
          <h3 className="text-xl font-bold">
            Já cursou · {record.passed.length}
          </h3>
          <ul aria-label="Disciplinas cursadas">
            {record.passed.map((code) => (
              <Row
                key={code}
                name={nameOf(code)}
                code={code}
                turmas={offered.get(code)?.sections.length}
                action="Desfazer"
                label={`Desfazer ${nameOf(code)}${repeated(code, record.passed)}`}
                onAction={() => onRecord(unmarked(record, new Set([code])))}
              />
            ))}
          </ul>
          {record.passed.length === 0 && (
            <p className="mt-2 text-sm text-ink-muted">Lista vazia.</p>
          )}
          {record.passed.some((code) => !names.has(code)) && (
            <p className="mt-2 text-xs text-ink-muted">
              Algumas aparecem só com o código. Abra o PDF do histórico de novo
              para ver o nome delas.
            </p>
          )}
        </div>
        <div>
          <h3 className="text-xl font-bold">
            Com turma {term ? `em ${term}` : "neste período"} · {open.length}
          </h3>
          <ul aria-label="Disciplinas que faltam">
            {open.map((code) => (
              <Row
                key={code}
                name={nameOf(code)}
                code={code}
                turmas={offered.get(code)?.sections.length}
                action="Já cursei"
                label={`Já cursei ${nameOf(code)}${repeated(code, open)}`}
                onAction={() => addPassed(code)}
              />
            ))}
          </ul>
          {open.length === 0 && (
            <p className="mt-2 text-sm text-ink-muted">Lista vazia.</p>
          )}
        </div>
      </div>
      <div>
        <label htmlFor={searchId} className="block text-sm font-semibold">
          Busque a disciplina que já cursou
        </label>
        <input
          id={searchId}
          type="search"
          autoComplete="off"
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          placeholder="Cálculo 1"
          className="mt-2 min-h-11 w-full placeholder:text-ink-faint rounded-control border border-line bg-surface px-3"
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
                  <span className="text-xs text-ink-muted">{code}</span>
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
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        {onSearch && (
          <button
            type="button"
            onClick={onSearch}
            className="min-h-11 text-sm font-semibold text-accent"
          >
            Buscar outras disciplinas
          </button>
        )}
        {hasRecord && (
          <button
            type="button"
            onClick={forget}
            className="min-h-11 text-sm text-ink-muted underline"
          >
            Apagar o histórico deste navegador
          </button>
        )}
      </div>
    </div>
  );
}
