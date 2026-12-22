import { useId, useState } from "react";
import {
  type Context,
  type CriterionId,
  CRITERIA,
} from "../../criteria/criteria";
import type { ScorePart } from "../../scoring/score";
import {
  type Tier,
  CRITERION_IDS,
  TIERS,
  hasData,
} from "../../scoring/weights";
import { TIER_NAMES } from "../planner/priorities";
import { quiet } from "./ui";

/** From the lightest to the heaviest. */
const STEPS = (Object.keys(TIERS) as Tier[]).toReversed();

/**
 * The priorities beside the deck, each one a card with its weight. The bar says how much of
 * its points the week on top wins, so the score is explained without a step of its own.
 */
export function DeckPriorities({
  tiers,
  context,
  dealing,
  parts,
  score,
  onTiers,
}: {
  tiers: Readonly<Record<CriterionId, Tier>>;
  context: Context;
  /** The points on screen are still the ones of the old weights. */
  dealing: boolean;
  parts: readonly ScorePart[];
  score: number;
  onTiers: (tiers: Readonly<Record<CriterionId, Tier>>) => void;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const won = new Map(parts.map((part) => [part.id, part]));
  return (
    <section aria-label="Suas prioridades" className="space-y-2">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={id}
        onClick={() => setOpen(!open)}
        className={`${quiet} w-full xl:hidden`}
      >
        {open ? "Fechar prioridades" : "De onde vem a nota e prioridades"}
      </button>
      <div id={id} className={`space-y-2 ${open ? "" : "max-xl:hidden"}`}>
        <h3 className="flex items-baseline justify-between text-sm font-bold">
          Suas prioridades
          <span className="text-xs font-semibold text-ink-muted">
            Nota desta semana: {Math.round(score)}
          </span>
        </h3>
        <p className="text-xs text-ink-muted">
          Mude um peso e o baralho se reordena.
        </p>
        <ul className="space-y-1.5">
          {CRITERION_IDS.filter((id) => hasData(id, context)).map((id) => {
            const { label } = CRITERIA[id];
            const tier = tiers[id];
            const at = STEPS.indexOf(tier);
            const part = won.get(id);
            const step = (to: number, sign: string, verb: string) => (
              <button
                type="button"
                disabled={!STEPS[to]}
                aria-label={`${verb} o peso de ${label}`}
                onClick={() => onTiers({ ...tiers, [id]: STEPS[to] })}
                className="size-11 shrink-0 rounded-control text-lg font-semibold text-accent hover:bg-tint disabled:text-ink-faint disabled:opacity-40 xl:size-8"
              >
                {sign}
              </button>
            );
            return (
              <li
                key={id}
                className="rounded-card border border-line bg-surface px-2.5 py-1.5"
              >
                <div className="flex items-center gap-1">
                  <span className="min-w-0 flex-1 text-[13px] leading-tight font-semibold">
                    {label}
                    <span
                      aria-live="polite"
                      className="block text-xs font-normal text-ink-muted"
                    >
                      {TIER_NAMES[tier]}
                    </span>
                  </span>
                  {step(at - 1, "−", "Diminuir")}
                  <b
                    className={`w-8 shrink-0 rounded-md py-1 text-center text-sm tabular-nums ${part ? "bg-accent-soft text-accent" : "bg-surface-2 text-ink-muted"}`}
                  >
                    ×{TIERS[tier]}
                  </b>
                  {step(at + 1, "+", "Aumentar")}
                </div>
                {part && (
                  <div
                    className={`mt-1 flex items-center gap-2 text-xs text-ink-muted tabular-nums ${dealing ? "opacity-40" : ""}`}
                  >
                    <span
                      aria-hidden
                      className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"
                    >
                      <span
                        className="block h-full rounded-full bg-accent transition-[width] motion-reduce:transition-none"
                        style={{ width: `${100 * part.value}%` }}
                      />
                    </span>
                    {Math.round(part.points)} de {Math.round(part.max)} pontos
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
