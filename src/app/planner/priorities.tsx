import {
  type Context,
  type CriterionId,
  type Shift,
  CRITERIA,
} from "../../criteria/criteria";
import {
  type Tier,
  CRITERION_IDS,
  TIERS,
  hasData,
} from "../../scoring/weights";

const ROWS = Object.keys(TIERS) as Tier[];
export const TIER_NAMES: Record<Tier, string> = {
  S: "Essencial",
  A: "Importante",
  B: "Bom ter",
  C: "Detalhe",
  off: "Não conta",
};
/** What is missing for a Criterion without data to start counting. */
const WAITING: Partial<Record<CriterionId, string>> = {
  preferredShift: "escolha o turno abaixo",
  avoidedSlots: "marque horários na semana",
  unlocks: "escolha o seu curso em “Meu curso”",
  seatsLeft: "as vagas entram na rematrícula",
};

/** The priority list (ADR 0003): each row is worth twice the next one. */
export function Priorities({
  tiers,
  shift,
  context,
  degreeRead = false,
  onTiers,
  onShift,
}: {
  tiers: Readonly<Record<CriterionId, Tier>>;
  shift: Shift | null;
  context: Context;
  /** The course was chosen: when nothing is locked, it is not for the lack of it. */
  degreeRead?: boolean;
  onTiers: (tiers: Readonly<Record<CriterionId, Tier>>) => void;
  onShift: (shift: Shift | null) => void;
}) {
  const waiting = degreeRead
    ? { ...WAITING, unlocks: "nenhuma obrigatória espera pré-requisito" }
    : WAITING;
  return (
    <div>
      <p className="mt-1 text-sm text-ink-muted">
        Suba ou desça cada critério. Uma linha vale o dobro da seguinte, e a
        nota muda na hora.
      </p>
      <div className="mt-3 divide-y divide-line rounded-card border border-line">
        {ROWS.map((tier, row) => (
          <div key={tier} className="p-3">
            <h3 className="mb-2 flex items-center justify-between text-sm font-semibold">
              {TIER_NAMES[tier]}{" "}
              <span className="rounded-full bg-surface-2 px-2 py-1 text-xs text-ink-muted">
                Peso {TIERS[tier]}
              </span>
            </h3>
            <ul aria-label={TIER_NAMES[tier]} className="mt-1 space-y-1">
              {CRITERION_IDS.filter((id) => tiers[id] === tier).map((id) => {
                const { label } = CRITERIA[id];
                const ready = hasData(id, context);
                const move = (to: number) => (
                  <button
                    type="button"
                    disabled={to < 0 || to >= ROWS.length}
                    aria-label={`${to < row ? "Subir" : "Descer"} ${label}`}
                    onClick={() => onTiers({ ...tiers, [id]: ROWS[to] })}
                    className="size-11 rounded-control text-ink-muted hover:bg-surface-2 disabled:invisible md:size-8"
                  >
                    {to < row ? "↑" : "↓"}
                  </button>
                );
                return (
                  <li
                    key={id}
                    className={`flex items-center rounded-control border pl-3 ${ready ? "border-line" : "border-dashed border-line-strong text-ink-muted"}`}
                  >
                    <span className="flex-1 py-1 text-sm">
                      {label}
                      {!ready && (
                        <span className="block text-xs">
                          ainda não conta: {waiting[id] ?? "sem dados"}
                        </span>
                      )}
                    </span>
                    {move(row - 1)}
                    {move(row + 1)}
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </div>
      <label className="mt-3 flex items-center justify-between gap-3 text-sm">
        Turno preferido
        <select
          value={shift ?? ""}
          onChange={(event) =>
            onShift((event.target.value || null) as Shift | null)
          }
          className="min-h-11 rounded-control border border-line-strong bg-surface px-3 md:min-h-9"
        >
          <option value="">Tanto faz</option>
          <option value="morning">Manhã</option>
          <option value="afternoon">Tarde</option>
          <option value="evening">Noite</option>
        </select>
      </label>
    </div>
  );
}
