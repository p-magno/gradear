import { useEffect, useRef, useState } from "react";
import { type CriterionId, CRITERIA } from "../../criteria/criteria";
import {
  type DuelCandidate,
  duelKey,
  isRelevant,
  pickDuel,
  resolveDuel,
} from "../../scoring/duels";
import { type Tier, CRITERION_IDS } from "../../scoring/weights";

export interface DuelOption extends DuelCandidate {
  /** The days and times, in words, for the Student to recognise the Schedule. */
  readonly summary: string;
}

const button =
  "min-h-11 rounded-control border border-line-strong px-4 text-sm hover:bg-surface-2 md:min-h-9";
const primary =
  "min-h-11 rounded-control bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-hover md:min-h-9";

function names(ids: readonly CriterionId[]): string {
  return ids.map((id) => CRITERIA[id].label).join(", ");
}

function betterAt(mine: DuelOption, other: DuelOption): CriterionId[] {
  return CRITERION_IDS.filter(
    (id) =>
      mine.values[id] - other.values[id] > 0 &&
      isRelevant(mine.values[id] - other.values[id]),
  );
}

/** A duel (ADR 0003): which of two Schedules the Student would rather have. */
export function Duel({
  options,
  tiers,
  onApply,
  onClose,
}: {
  /** The best Schedules, with the value of each Criterion; they change as the tiers change. */
  options: readonly DuelOption[];
  tiers: Readonly<Record<CriterionId, Tier>>;
  onApply: (tiers: Readonly<Record<CriterionId, Tier>>) => void;
  onClose: () => void;
}) {
  const [asked, setAsked] = useState<ReadonlySet<string>>(new Set());
  const [said, setSaid] = useState("");
  const heading = useRef<HTMLHeadingElement>(null);
  const end = useRef<HTMLDivElement>(null);
  const pair = pickDuel(options, { asked }) as
    readonly [DuelOption, DuelOption] | null;
  const key = pair ? duelKey(pair[0], pair[1]) : "";
  const asking = pair !== null;
  useEffect(
    () => (asking ? heading.current : end.current)?.focus(),
    [key, asking],
  );

  function choose(chosen: DuelOption, other: DuelOption) {
    const result = resolveDuel(tiers, chosen.values, other.values);
    onApply(result.tiers);
    setAsked(new Set(asked).add(duelKey(chosen, other)));
    const parts = [
      result.raised.length > 0 && `Subiu: ${names(result.raised)}.`,
      result.lowered.length > 0 && `Desceu: ${names(result.lowered)}.`,
    ].filter(Boolean);
    setSaid(parts.length > 0 ? parts.join(" ") : "Nada mudou na lista.");
  }

  return (
    <section
      aria-labelledby="duel-title"
      className="rounded-card border border-line bg-surface p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <h2 id="duel-title" className="text-lg font-bold">
          Qual grade você prefere?
        </h2>
        <button type="button" onClick={onClose} className={button}>
          Fechar
        </button>
      </div>
      {pair ? (
        <>
          <p role="status" className="mt-1 text-sm text-ink-muted">
            {said}
          </p>
          <h3 ref={heading} tabIndex={-1} className="sr-only">
            Escolha uma das duas grades
          </h3>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            {pair.map((option, i) => {
              const other = pair[1 - i];
              const label = i === 0 ? "Grade A" : "Grade B";
              const strong = betterAt(option, other);
              return (
                <fieldset
                  key={option.key}
                  aria-label={label}
                  className="rounded-control border border-line p-3"
                >
                  <p className="font-semibold">{label}</p>
                  <p className="mt-1 text-sm">{option.summary}</p>
                  <p className="mt-2 text-sm text-ink-muted">
                    {strong.length > 0
                      ? `Melhor em: ${names(strong)}`
                      : "Não é melhor em nada de forma clara"}
                  </p>
                  <button
                    type="button"
                    aria-label={`Prefiro esta: ${label}`}
                    onClick={() => choose(option, other)}
                    className={`${primary} mt-3`}
                  >
                    Prefiro esta
                  </button>
                </fieldset>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setAsked(new Set(asked).add(key))}
            className={`${button} mt-3`}
          >
            Pular
          </button>
        </>
      ) : (
        <div ref={end} role="status" tabIndex={-1} className="mt-3 text-sm">
          {said && <p>{said}</p>}
          <p>
            {asked.size === 0
              ? "As melhores grades são parecidas para o que você escolheu: não há o que perguntar."
              : "Acabaram os pares diferentes para perguntar."}
          </p>
          <button type="button" onClick={onClose} className={`${primary} mt-3`}>
            Voltar para as prioridades
          </button>
        </div>
      )}
    </section>
  );
}
