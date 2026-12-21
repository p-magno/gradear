import { useState, type FormEvent } from "react";
import type { Invitation } from "../../questionnaire/eligible";
import {
  QUESTIONS,
  COMMENT_HINT,
  COMMENT_MAX,
  validateComment,
} from "../../questionnaire/questions";

export const primary =
  "min-h-11 rounded-control bg-accent px-4 font-medium text-on-accent hover:bg-accent-hover disabled:opacity-60";
export function Website() {
  return (
    <input
      className="sr-only"
      aria-hidden="true"
      tabIndex={-1}
      autoComplete="off"
      name="website"
    />
  );
}
function payload(
  { course, professor, term, status, mention }: Invitation,
  data: FormData,
) {
  const answers = Object.fromEntries(
    QUESTIONS.map(({ id, options }) => [
      id,
      options.find((option) => String(option.value) === data.get(id))?.value,
    ]),
  );
  const result =
    data.has("result") && status !== "enrolled" && mention
      ? { status, mention }
      : undefined;
  return {
    course,
    professor,
    term,
    answers,
    comment: validateComment(data.get("comment")),
    website: data.get("website"),
    result,
  };
}
function Receipt({ code }: { code: string }) {
  const [notice, setNotice] = useState("");
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setNotice("Código copiado.");
    } catch {
      setNotice("Selecione o código para copiar manualmente.");
    }
  }
  return (
    <div className="space-y-3" role="status">
      <p>
        Guarde este código. Com ele você pede para apagar esta resposta em
        Privacidade.
      </p>
      <code className="block select-all text-lg">{code}</code>
      <button type="button" className={primary} onClick={copy}>
        Copiar código
      </button>
      <p>{notice}</p>
    </div>
  );
}
function Questions() {
  return QUESTIONS.map(({ id, label, options }) => (
    <fieldset key={id}>
      <legend className="font-semibold">{label}</legend>
      <div className="flex flex-wrap gap-x-4">
        {options.map((option) => (
          <label
            key={option.value}
            className="flex min-h-11 cursor-pointer items-center gap-2"
          >
            <input
              type="radio"
              required
              className="accent-accent"
              name={id}
              value={option.value}
            />
            {option.label}
          </label>
        ))}
      </div>
    </fieldset>
  ));
}
interface Props {
  item: Invitation;
  onSent: () => void;
  onBack: () => void;
}
export function Questionnaire({ item, onSent, onBack }: Props) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError(false);
    try {
      const response = await fetch("/api/questionnaire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload(item, new FormData(event.currentTarget))),
      });
      if (response.status !== 201) throw new Error();
      const receipt = await response.json();
      if (typeof receipt.code !== "string" || !receipt.code) throw new Error();
      setCode(receipt.code);
      onSent();
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <h2 tabIndex={-1} id="question-title" className="text-xl font-semibold">
        {item.name}
      </h2>
      <p className="mb-4 text-ink-muted">
        {item.professor} · {item.term}
      </p>
      {code ? (
        <Receipt code={code} />
      ) : (
        <form aria-busy={busy} onSubmit={submit} className="space-y-4">
          <Website />
          <Questions />
          <label className="block font-semibold" htmlFor="comment">
            Comentário
          </label>
          <p id="hint" className="text-sm text-ink-muted">
            {COMMENT_HINT}
          </p>
          <textarea
            id="comment"
            name="comment"
            aria-describedby="hint"
            maxLength={COMMENT_MAX}
            className="w-full rounded-control border border-line-strong p-2"
          />
          {item.status !== "enrolled" && item.mention && (
            <label className="flex items-start gap-3 border-y border-line py-4">
              <input
                type="checkbox"
                className="mt-1 size-5 shrink-0 accent-accent"
                name="result"
              />
              Enviar também o meu resultado nesta disciplina: professor,
              disciplina, período, situação (aprovado ou reprovado) e menção.
              Nunca o meu nome nem a minha matrícula. Serve para uma taxa de
              aprovação provisória.
            </label>
          )}
          <p className="text-sm">
            Vai para o Gradear: professor, disciplina, período, as suas
            respostas e o comentário. Não vai: nome, matrícula, IP nem o
            histórico. O comentário é reescrito e revisado antes de aparecer.
          </p>
          {error && (
            <p role="alert">
              Não foi possível enviar. Tente novamente mais tarde.
            </p>
          )}
          <button type="submit" className={primary} disabled={busy}>
            {busy ? "Enviando…" : "Enviar"}
          </button>
        </form>
      )}
      <button
        type="button"
        className="mt-2 min-h-11 text-accent"
        disabled={busy}
        onClick={onBack}
      >
        {code ? "Concluir" : "Voltar"}
      </button>
    </>
  );
}
