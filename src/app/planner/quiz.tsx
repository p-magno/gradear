import { useEffect, useRef, useState } from "react";
import type { CriterionId, Shift } from "../../criteria/criteria";
import { QUESTIONS, quizResult } from "../../scoring/profiles";
import type { Tier } from "../../scoring/weights";

const button =
  "min-h-11 rounded-control border border-line-strong px-4 text-sm hover:bg-surface-2 disabled:opacity-40 md:min-h-9";
const primary =
  "min-h-11 rounded-control bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-hover disabled:opacity-40 md:min-h-9";

/** The archetype quiz (ADR 0003): a few everyday questions that end in a Profile. */
export function Quiz({
  onApply,
  onClose,
}: {
  onApply: (
    tiers: Readonly<Record<CriterionId, Tier>>,
    shift: Shift | null,
  ) => void;
  onClose: () => void;
}) {
  const [step, setStep] = useState(0);
  const [answers, setAnswers] = useState<readonly number[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const done = step >= QUESTIONS.length;
  useEffect(() => heading.current?.focus(), [step]);

  const question = QUESTIONS[step];
  const picked = answers[step];

  return (
    <section
      aria-labelledby="quiz-title"
      className="rounded-card border border-line bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id="quiz-title" className="text-lg font-bold">
          Que tipo de estudante é você?
        </h2>
        <button type="button" onClick={onClose} className={button}>
          Fechar
        </button>
      </div>
      {done ? (
        <Result
          answers={answers}
          heading={heading}
          onApply={onApply}
          onRestart={() => {
            setAnswers([]);
            setStep(0);
          }}
        />
      ) : (
        <form
          className="mt-3"
          onSubmit={(event) => {
            event.preventDefault();
            if (picked !== undefined) setStep(step + 1);
          }}
        >
          <p className="text-sm text-ink-muted">
            Pergunta {step + 1} de {QUESTIONS.length}
          </p>
          <fieldset aria-labelledby={`question-${question.id}`}>
            <legend className="sr-only">{question.text}</legend>
            <h3
              id={`question-${question.id}`}
              ref={heading}
              tabIndex={-1}
              className="mt-1 text-base font-semibold"
            >
              {question.text}
            </h3>
            <div className="mt-2 space-y-2">
              {question.options.map((option, i) => (
                <label
                  key={option.label}
                  className="flex min-h-11 cursor-pointer items-center gap-3 rounded-control border border-line px-3 has-checked:border-accent has-checked:bg-accent-soft md:min-h-9"
                >
                  <input
                    type="radio"
                    name={question.id}
                    checked={picked === i}
                    onChange={() =>
                      setAnswers(
                        Object.assign([...answers], { [step]: i }) as number[],
                      )
                    }
                  />
                  <span className="text-sm">{option.label}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep(step - 1)}
              className={button}
            >
              Voltar
            </button>
            <button
              type="submit"
              disabled={picked === undefined}
              className={primary}
            >
              {step === QUESTIONS.length - 1 ? "Ver resultado" : "Próxima"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

function Result({
  answers,
  heading,
  onApply,
  onRestart,
}: {
  answers: readonly number[];
  heading: React.RefObject<HTMLHeadingElement | null>;
  onApply: (
    tiers: Readonly<Record<CriterionId, Tier>>,
    shift: Shift | null,
  ) => void;
  onRestart: () => void;
}) {
  const { profile, tiers, shift } = quizResult(answers);
  return (
    <div className="mt-3">
      <p className="text-sm text-ink-muted">Seu perfil é</p>
      <h3 ref={heading} tabIndex={-1} className="text-xl font-bold">
        {profile.name}
      </h3>
      <p className="mt-1 text-sm">{profile.description}</p>
      <p className="mt-1 text-sm text-ink-muted">
        Isso reorganiza a lista de prioridades. Você ajusta o que quiser depois.
      </p>
      <div className="mt-3 flex gap-2">
        <button type="button" onClick={onRestart} className={button}>
          Refazer
        </button>
        <button
          type="button"
          onClick={() => onApply(tiers, shift)}
          className={primary}
        >
          Usar este perfil
        </button>
      </div>
    </div>
  );
}
