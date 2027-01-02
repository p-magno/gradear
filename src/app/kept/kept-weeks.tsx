import { useState } from "react";
import type { PlannedSchedule } from "../../planner/plan";
import { describeTimes, plural } from "../../text/format";
import {
  describeFreeDays,
  describeWait,
  waitMinutes,
} from "../../text/week-summary";
import { type ProfessorChoices, avoidedIn } from "../../planner/professors";
import { AvoidedNotice } from "../professors/avoided-notice";
import type { Reviews } from "../../adapters/unb/reviews";
import { EMPTY_WEEK, type WeekMask } from "../../engine/week-mask";
import { Dialog } from "../dialog";
import { BlockedNotice } from "../planner/blocked-notice";
import { Compare } from "../planner/compare";
import { MiniWeek } from "../planner/mini-week";
import {
  type Look,
  MAX_COMPARED,
  colorsOf,
  scheduleKey,
} from "../planner/schedule-list";
import { ScoreRing } from "../planner/score";

const BUTTON =
  "min-h-11 rounded-control border border-line-strong px-3 text-sm font-semibold hover:bg-tint md:min-h-9";

/** The weeks the student kept, at any moment: look, compare, take one out or stay with one. */
export function KeptWeeks({
  weeks,
  hidden,
  names,
  looks,
  reviews,
  professors = {},
  blocked = EMPTY_WEEK,
  onDrop,
  onPick,
  onClose,
}: {
  weeks: readonly PlannedSchedule[];
  /** Kept weeks that do not fit the choices of now. */
  hidden: number;
  names: ReadonlyMap<string, string>;
  looks: ReadonlyMap<string, Look>;
  /** Only when the ratings may be shown (ADR 0028). */
  reviews?: Reviews;
  professors?: ProfessorChoices;
  /** The hours marked "Não posso": a kept week with a class there stays, and says it. */
  blocked?: WeekMask;
  onDrop: (key: string) => void;
  onPick: (key: string) => void;
  onClose: () => void;
}) {
  const [marked, setMarked] = useState<readonly string[]>([]);
  const [comparing, setComparing] = useState(false);
  const chosen = weeks.filter((week) => marked.includes(scheduleKey(week)));
  const colors = colorsOf(looks);
  return (
    <Dialog title="Semanas guardadas" onClose={onClose}>
      {comparing && chosen.length > 1 ? (
        <Compare
          schedules={chosen}
          ranked={weeks}
          title="Guardada"
          reviews={reviews}
          names={names}
          looks={looks}
          professors={professors}
          onClose={() => setComparing(false)}
        />
      ) : (
        <div className="space-y-3">
          {weeks.length === 0 ? (
            <p className="text-sm text-ink-muted">
              Nenhuma semana guardada ainda. No baralho, toque em Guardar.
            </p>
          ) : (
            <p className="text-sm text-ink-muted">
              Ficam salvas neste aparelho, sem conta.
            </p>
          )}
          <ul aria-label="Semanas guardadas" className="space-y-2">
            {weeks.map((week, i) => {
              const key = scheduleKey(week);
              const name = `guardada ${i + 1}`;
              return (
                <li
                  key={key}
                  className="grid grid-cols-[5rem_1fr] gap-3 rounded-card border border-line p-3"
                >
                  <MiniWeek
                    picks={week.picks}
                    colors={colors}
                    className="w-full self-start"
                  />
                  <div className="min-w-0 space-y-1 text-sm">
                    <p className="flex items-center gap-2">
                      <ScoreRing score={week.score} size={38} />
                      <b>Guardada {i + 1}</b>
                    </p>
                    <p className="text-ink-muted">
                      {describeWait(waitMinutes(week.picks))} ·{" "}
                      {describeFreeDays(week.picks)}
                    </p>
                    <AvoidedNotice names={avoidedIn(week.picks, professors)} />
                    <BlockedNotice picks={week.picks} blocked={blocked} />
                    <ul>
                      {week.picks.map((s) => (
                        <li key={s.course}>
                          {names.get(s.course) ?? s.course} · turma {s.id}
                          <span className="text-ink-muted">
                            {" "}
                            · {describeTimes(s)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="col-span-2 flex flex-wrap items-center gap-2">
                    <label className="mr-auto flex min-h-11 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        aria-label={`Comparar a ${name}`}
                        checked={marked.includes(key)}
                        disabled={
                          !marked.includes(key) && chosen.length >= MAX_COMPARED
                        }
                        onChange={() =>
                          setMarked(
                            marked.includes(key)
                              ? marked.filter((k) => k !== key)
                              : [...marked, key],
                          )
                        }
                        className="size-4 accent-accent"
                      />
                      Comparar
                    </label>
                    <button
                      type="button"
                      className={BUTTON}
                      aria-label={`Tirar a ${name}`}
                      onClick={() => onDrop(key)}
                    >
                      Tirar
                    </button>
                    <button
                      type="button"
                      className="primary"
                      aria-label={`Ficar com a ${name}`}
                      onClick={() => onPick(key)}
                    >
                      Ficar com esta
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
          {chosen.length > 1 && (
            <button
              type="button"
              className="primary w-full"
              onClick={() => setComparing(true)}
            >
              Comparar {chosen.length} guardadas
            </button>
          )}
          {hidden > 0 && (
            <p className="text-sm text-ink-muted">
              {plural(hidden, "guardada não cabe", "guardadas não cabem")} nas
              escolhas de agora. Volta a aparecer se as escolhas voltarem.
            </p>
          )}
        </div>
      )}
    </Dialog>
  );
}
