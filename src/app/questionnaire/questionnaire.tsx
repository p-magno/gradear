import { useState } from "react";
import {
  type Invitation,
  type Subject,
  pairOf,
} from "../../questionnaire/eligible";
import { clearDraft, loadDraft, saveDraft } from "../../questionnaire/draft";
import { nextRound } from "../../questionnaire/next-round";
import { loadAsked } from "../../questionnaire/state";
import {
  type Answers,
  COMMENT_HINT,
  COMMENT_MAX,
  QUESTIONS,
  validateComment,
} from "../../questionnaire/questions";
import { titleCase } from "../../adapters/unb/offering";
import { personName } from "../../text/format";
import { Replies, Talk } from "./talk";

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

/** How the calendar asks each question, and how it says an answer that is only a number. */
const ASKS: Record<keyof Answers, string> = {
  teaching: "De 1 a 5, como foi a didática?",
  recommend: "Você recomendaria para um amigo?",
  passEase: "Passar foi fácil?",
  ssEase: "E tirar SS?",
  fairExams: "As provas cobraram o que foi dado em aula?",
  classEnd: "Quando as aulas costumavam terminar?",
  attendance: "Tinha chamada?",
  studyHours: "Quantas horas por semana você estudava fora da aula?",
  materialEnough: "O material e as provas antigas bastavam para estudar?",
  tutor: "Tinha monitoria?",
};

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
    <div className="mb-3 flex flex-wrap items-center gap-3">
      <code className="block rounded-control bg-tint px-3 py-2 text-base select-all">
        {code}
      </code>
      <button type="button" className={primary} onClick={copy}>
        Copiar código
      </button>
      <p role="status" className="text-sm">
        {notice}
      </p>
    </div>
  );
}

/** Only a refusal by a limit has a reason the student can act on. */
export async function limitReason(
  response: Response,
): Promise<string | undefined> {
  if (response.status !== 429) return undefined;
  const refusal = await response.json().catch(() => null);
  return typeof refusal?.error === "string" ? refusal.error : undefined;
}

const FAILED = "Não foi possível enviar. Tente novamente mais tarde.";
const KEPT = "As suas respostas ficam guardadas neste aparelho por até 7 dias.";
const KEPT_HERE =
  "As suas respostas continuam aqui enquanto esta janela estiver aberta.";
const AGAIN =
  "Este docente já foi avaliado nesta disciplina neste aparelho, talvez em outra aba. Esta resposta não foi enviada.";

interface Props {
  item: Subject & Partial<Pick<Invitation, "status" | "mention">>;
  /** The open page says so in the answer: there is no transcript behind it (ADR 0055). */
  origin?: "open";
  /** How many other classes may still be told. */
  others: number;
  onSent: () => void;
  onNext: () => void;
  /** Back to the choice of the class; what was answered here is dropped. */
  onBack: () => void;
  /** Ends the talk. */
  onEnd: () => void;
}

/** What was already answered about this class, when it was left before sending (ADR 0059). */
function resume(item: Subject) {
  const draft = loadDraft();
  const same =
    draft && pairOf(draft) === pairOf(item) && draft.term === item.term;
  const { answers, comment } = same ? draft : { answers: {}, comment: "" };
  const next = QUESTIONS.findIndex(({ id }) => answers[id] === undefined);
  return { answers, comment, at: next === -1 ? QUESTIONS.length : next };
}

/** One question at a time, and only the last screen sends anything (ADRs 0035 and 0044). */
export function Questionnaire({
  item,
  origin,
  others,
  onSent,
  onNext,
  onBack,
  onEnd,
}: Props) {
  const [draft] = useState(() => resume(item));
  const [answers, setAnswers] = useState<Partial<Answers>>(draft.answers);
  const [at, setAt] = useState(draft.at);
  const [comment, setComment] = useState(draft.comment);
  /** Whether the device keeps the draft: the storage may be blocked. */
  const [kept, setKept] = useState(true);
  const [consent, setConsent] = useState(false);
  const [code, setCode] = useState("");
  const [showsOn, setShowsOn] = useState("");
  const [unsure, setUnsure] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const who = personName(item.professor);
  const { status, mention } = item;
  const mayTell = !!status && status !== "enrolled" && !!mention;

  function keep(next: { answers: Partial<Answers>; comment: string }) {
    const { course, professor, term } = item;
    setAnswers(next.answers);
    setComment(next.comment);
    setKept(saveDraft({ course, professor, term, ...next }));
  }

  async function submit(form: HTMLFormElement) {
    // Another tab may have sent it since this one was opened.
    if (loadAsked().answered.includes(pairOf(item))) {
      setError(AGAIN);
      return;
    }
    const stay = kept ? KEPT : KEPT_HERE;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/questionnaire", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          course: item.course,
          professor: item.professor,
          term: item.term,
          origin,
          answers,
          comment: validateComment(comment),
          website: new FormData(form).get("website"),
          result: consent && mayTell ? { status, mention } : undefined,
        }),
      });
      // 202: the answer may have been saved, so it must not be sent again (ADR 0046).
      if (response.status !== 201 && response.status !== 202) {
        setError(`${(await limitReason(response)) ?? FAILED} ${stay}`);
        return;
      }
      const receipt = await response.json();
      if (typeof receipt.code !== "string" || !receipt.code) throw new Error();
      setUnsure(response.status === 202);
      setCode(receipt.code);
      setShowsOn(nextRound(new Date()));
      clearDraft();
      onSent();
    } catch {
      setError(`${FAILED} ${stay}`);
    } finally {
      setBusy(false);
    }
  }

  if (code) {
    return (
      <Talk
        says={
          unsure
            ? "Sua resposta pode ter sido salva. Não precisa enviar de novo."
            : "Valeu! Quem vier depois vai escolher melhor."
        }
        hint={
          unsure
            ? "O serviço que guarda as respostas não confirmou a tempo. Guarde este código: se ela foi salva, é com ele que você pede para apagar, em Privacidade."
            : "Guarde este código. Com ele você pede para apagar esta resposta em Privacidade."
        }
        onClose={onEnd}
      >
        <Receipt code={code} />
        <p className="mb-3 text-sm text-ink-muted">
          {unsure ? "Se foi salva, ela" : "Ela"} entra na contagem a partir de
          domingo, {showsOn}. A nota só aparece com três respostas, e o
          comentário, depois de revisado.
        </p>
        <Replies
          options={[
            ...(others > 0
              ? [{ label: "Contar de outra disciplina", onPick: onNext }]
              : []),
            { label: "Terminar", onPick: onEnd, quiet: others > 0 },
          ]}
        />
      </Talk>
    );
  }
  const back = {
    label:
      at > 0
        ? "Voltar uma pergunta"
        : others > 0
          ? "Escolher outra disciplina"
          : "Agora não",
    onPick: () => {
      if (at > 0) setAt(at - 1);
      else if (others > 0) onBack();
      else onEnd();
    },
    quiet: true,
  };
  const question = QUESTIONS[at];
  if (question) {
    return (
      <Talk
        says={ASKS[question.id]}
        hint={`${titleCase(item.name)} · ${who} · ${item.term}`}
        step={`${at + 1} de ${QUESTIONS.length}`}
        onClose={onEnd}
      >
        <Replies
          wide
          options={question.options.map(({ value, label }) => ({
            label,
            onPick: () => {
              keep({
                answers: { ...answers, [question.id]: value },
                comment,
              });
              setAt(at + 1);
            },
          }))}
        />
        <Replies options={[back]} />
      </Talk>
    );
  }
  return (
    <Talk
      says="Quer contar algo com as suas palavras?"
      hint={COMMENT_HINT}
      onClose={onEnd}
    >
      <form
        aria-busy={busy}
        className="space-y-3 text-sm"
        onSubmit={(event) => {
          event.preventDefault();
          void submit(event.currentTarget);
        }}
      >
        <Website />
        <textarea
          aria-label="Comentário"
          maxLength={COMMENT_MAX}
          rows={3}
          value={comment}
          onChange={(event) => keep({ answers, comment: event.target.value })}
          className="w-full rounded-control border border-line-strong bg-surface p-2 text-base"
        />
        {mayTell && (
          <label className="flex items-start gap-3">
            <input
              type="checkbox"
              className="mt-0.5 size-5 shrink-0 accent-accent"
              checked={consent}
              onChange={(event) => setConsent(event.target.checked)}
            />
            Enviar também o meu resultado nesta disciplina: professor,
            disciplina, período, situação (aprovado ou reprovado) e menção.
            Nunca o meu nome nem a minha matrícula. Serve para uma taxa de
            aprovação provisória.
          </label>
        )}
        <p className="text-ink-muted">
          Vai para o Gradear: professor, disciplina, período, as suas respostas
          {origin
            ? ", o comentário e o aviso “sem histórico”"
            : " e o comentário"}
          . Não vai: nome, matrícula nem o histórico. O IP não é guardado: só
          limita envios repetidos (veja Privacidade). O comentário é reescrito e
          revisado antes de aparecer.
        </p>
        {error && (
          <p role="alert" className="text-bad">
            {error}
          </p>
        )}
        <div className="flex flex-wrap gap-2">
          <button type="submit" className={primary} disabled={busy}>
            {busy ? "Enviando…" : "Enviar"}
          </button>
          <button
            type="button"
            disabled={busy}
            className="min-h-11 px-3 font-semibold text-accent"
            onClick={() => setAt(QUESTIONS.length - 1)}
          >
            Voltar uma pergunta
          </button>
        </div>
      </form>
    </Talk>
  );
}
