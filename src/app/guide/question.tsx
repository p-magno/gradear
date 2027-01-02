import { useId } from "react";
import { CONDITIONS, CONDITION_IDS, countWith } from "../../guide/conditions";
import type { ConditionId } from "../../guide/conditions";
import { maskOf, toggleAnswer } from "../../guide/answers";
import { plural } from "../../text/format";
import {
  Icon,
  type IconName,
  Kicker,
  StepTitle,
  link,
  primary,
  quiet,
} from "./ui";

const ICONS: Record<ConditionId, IconName> = {
  freeSaturday: "sab",
  lunchEveryDay: "almoco",
  aFreeDay: "sol",
  freeMonday: "sol",
  freeTuesday: "sol",
  freeWednesday: "sol",
  freeThursday: "sol",
  freeFriday: "sol",
  fewerDays: "sab",
  freeMornings: "sol",
  freeAfternoons: "sol",
  noLateThenEarly: "buraco",

  littleWaiting: "buraco",
  neverForOneClass: "uma",
  noMarathon: "maratona",
  lunchMostDays: "almoco",
  noLongWaiting: "buraco",
};

const MOST = 2;

/**
 * Questions 1 and 2: each option says how many Schedules would stay before it is touched.
 * One that leaves none is blocked and says why; any answer can be undone.
 */
export function Question({
  first,
  want,
  avoid,
  tally,
  complete,
  onToggle,
  onBack,
  onNext,
  onList,
}: {
  first: boolean;
  want: readonly ConditionId[];
  avoid: readonly ConditionId[];
  tally: readonly number[] | null;
  complete: boolean;
  onToggle: (id: ConditionId) => void;
  onBack: () => void;
  onNext: () => void;
  onList: () => void;
}) {
  const filtersId = useId();
  const asks = first ? "want" : "avoid";
  const chosen = first ? want : avoid;
  /** Question 2 counts on top of what question 1 settled. */
  const settled = first ? [] : want;
  const total = tally
    ? countWith(tally, maskOf([...settled, ...chosen]))
    : null;
  const options = CONDITION_IDS.filter(
    (id) =>
      CONDITIONS[id].asks === asks &&
      CONDITIONS[id].criterion &&
      !("weekday" in CONDITIONS[id]),
  );
  const filters = CONDITION_IDS.filter(
    (id) => CONDITIONS[id].asks === asks && !CONDITIONS[id].criterion,
  );
  const otherDays = CONDITION_IDS.filter(
    (id) => "weekday" in CONDITIONS[id] && id !== "freeFriday",
  );
  const selectedDay = otherDays.find((id) => chosen.includes(id));
  const atLeast = complete ? "" : "pelo menos ";

  function option(id: ConditionId) {
    const { label, detail } = CONDITIONS[id];
    const on = chosen.includes(id);
    const next = toggleAnswer(chosen, id);
    const count =
      on || !tally ? total : countWith(tally, maskOf([...settled, ...next]));
    const full = next.length > MOST;
    const none = complete && !on && count === 0;
    const counting = !on && !tally;
    const blocked = full || none || counting;
    return (
      <button
        key={id}
        type="button"
        aria-pressed={on}
        disabled={blocked}
        onClick={() => onToggle(id)}
        className={`grid min-h-[3.75rem] w-full grid-cols-[2.25rem_1fr_auto] items-center gap-2.5 rounded-card border p-2.5 text-left md:min-h-[5.5rem] md:grid-cols-[2.6rem_1fr_auto] md:gap-3 md:p-4 ${
          on
            ? "border-transparent bg-accent-soft shadow-[inset_0_0_0_2px_var(--accent)]"
            : blocked
              ? "border-dashed border-line-strong bg-surface text-ink-muted"
              : "border-line bg-surface hover:bg-surface-2"
        }`}
      >
        <span
          className={`grid size-9 place-items-center rounded-control md:size-[2.6rem] ${
            on ? "bg-accent text-on-accent" : "bg-accent-soft text-accent"
          } ${blocked ? "!bg-tint !text-ink-muted" : ""}`}
        >
          <Icon name={on ? "check" : ICONS[id]} />
        </span>
        <span>
          <strong className="block text-sm md:text-base">{label}</strong>
          {/* The wait is on every option: a screen reader hears it once, in the bar below. */}
          <small
            aria-hidden={counting || undefined}
            className="block text-xs text-ink-muted md:text-sm"
          >
            {counting
              ? "Embaralhando as grades…"
              : none
                ? "Nenhuma grade combina com o que você marcou"
                : full
                  ? "Desmarque uma opção para trocar"
                  : on
                    ? first
                      ? detail
                      : "Fora da sua lista"
                    : detail}
          </small>
        </span>
        <span className="text-right">
          <b className="block text-base tabular-nums md:text-xl">
            {blocked || (!complete && count === 0)
              ? "–"
              : count?.toLocaleString("pt-BR")}
          </b>
          <small className="block text-[11px] text-ink-muted md:text-xs">
            {on ? "restam" : "ficariam"}
          </small>
        </span>
      </button>
    );
  }
  return (
    <section
      className="space-y-3 md:space-y-4"
      aria-label={`Pergunta ${first ? 1 : 2} de 3`}
    >
      <div className="space-y-1.5">
        <Kicker>Pergunta {first ? 1 : 2} de 3</Kicker>
        <StepTitle>
          {first
            ? "O que não pode faltar na sua semana?"
            : "O que estraga a sua semana?"}
        </StepTitle>
        <p className="text-sm text-ink-muted md:text-[15px]">
          {first
            ? "Escolha até duas opções. As prioridades abaixo viram essenciais na nota."
            : "Escolha até duas opções. As situações abaixo ganham peso na nota."}
        </p>
      </div>
      <ul className="grid gap-2 md:grid-cols-2 md:gap-3">
        {options.map((id) => (
          <li key={id}>{option(id)}</li>
        ))}
        {first && (
          <>
            <li>{option("freeFriday")}</li>
            <li>
              <details>
                <summary className="cursor-pointer rounded-card border border-line bg-surface p-4 text-sm font-bold text-accent md:text-base">
                  {selectedDay
                    ? CONDITIONS[selectedDay].label + " · Trocar dia"
                    : "Escolher de segunda a quinta"}
                </summary>
                <div className="mt-2 grid gap-2">{otherDays.map(option)}</div>
              </details>
            </li>
          </>
        )}
      </ul>
      <p id={filtersId} className="text-sm font-semibold text-ink-muted">
        Filtros que mantêm os pesos da nota
      </p>
      <ul
        aria-labelledby={filtersId}
        className="grid gap-2 md:grid-cols-2 md:gap-3"
      >
        {filters.map((id) => (
          <li key={id}>{option(id)}</li>
        ))}
      </ul>
      {complete && total === 0 && (
        <p role="alert" className="text-sm text-bad">
          Nenhuma grade tem tudo isso junto. Desmarque uma opção para continuar.
        </p>
      )}
      <button type="button" onClick={onList} className={link}>
        <Icon name="list" />
        Ver a lista completa de grades
      </button>
      <div className="action-bar flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          aria-label="Voltar"
          className={quiet}
        >
          <Icon name="left" />
        </button>
        <b role="status" className="tabular-nums">
          {total === null
            ? "Contando…"
            : !complete && total === 0
              ? "nenhuma apareceu a tempo"
              : `${atLeast}${plural(total, "grade", "grades")}`}
        </b>
        <button
          type="button"
          onClick={onNext}
          disabled={total === null || (complete && total === 0)}
          className={primary}
        >
          {first ? "Continuar" : "Ver finalistas"}
          <Icon name="arrow" />
        </button>
      </div>
    </section>
  );
}
