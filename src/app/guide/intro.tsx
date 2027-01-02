import type { ReactNode } from "react";
import type { Section } from "../../engine/section";
import { plural } from "../../text/format";
import { MiniWeek } from "./week-grid";
import { Icon, Kicker, Ring, StepTitle, link, primary, quiet } from "./ui";

/** The first screen of the path: how many weeks fit, and a real one to look at. */
export function Intro({
  term,
  total,
  failed,
  complete,
  wayOut,
  marked,
  cannot,
  best,
  colorOf,
  onStart,
  onList,
  onCourses,
}: {
  term: string;
  total: number | null;
  failed: boolean;
  complete: boolean;
  /** What to do when no week fits; it takes the place of what would lead nowhere. */
  wayOut: ReactNode;
  /** Whether some hour is marked "Não posso". */
  marked: boolean;
  /** The line that opens the week to mark them. */
  cannot: ReactNode;
  best: { picks: readonly Section[]; score: number } | null;
  colorOf: (course: string) => string;
  onStart: () => void;
  onList: () => void;
  onCourses: () => void;
}) {
  return (
    <section className="grid items-center gap-5 md:grid-cols-2 md:gap-10 md:pt-6">
      <div className="space-y-4">
        <Kicker>Matrícula · {term}</Kicker>
        <StepTitle>
          {wayOut
            ? "Ainda não dá para montar a grade."
            : "Sua grade em cinco minutos."}
        </StepTitle>
        {wayOut || (
          <>
            {!failed && (
              <p className="text-[15px] leading-relaxed text-ink-muted md:text-[17px]">
                {total === null
                  ? "Embaralhando as grades…"
                  : `Há ${complete ? "" : "pelo menos "}${plural(total, "grade", "grades")} sem choque ${marked ? "e nos horários em que você pode" : "de horário"}. Responda a três perguntas e leve os códigos das turmas para o SIGAA.`}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onStart}
                disabled={total === null}
                className={`${primary} md:min-h-[3.25rem] md:text-base`}
              >
                Começar
                <Icon name="arrow" />
              </button>
              <button type="button" onClick={onList} className={link}>
                Ver melhores grades
              </button>
            </div>
          </>
        )}
        {/* Without a schedule it stays only for who marked an hour, which may be why. */}
        {(marked || !wayOut) && cannot}
        <button type="button" onClick={onCourses} className={quiet}>
          <Icon name="list" />
          Mudar as disciplinas
        </button>
      </div>
      {best && (
        <div className="overflow-hidden rounded-card border border-line shadow-(--shadow-lift)">
          <div
            aria-hidden
            className="h-16 bg-cover bg-[center_64%] md:h-36"
            style={{ backgroundImage: "var(--scenery)" }}
          />
          <div className="space-y-3 bg-surface p-3 md:p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold">Uma semana possível</h3>
                <small className="text-ink-muted">
                  {plural(best.picks.length, "disciplina", "disciplinas")} · Sem
                  conflitos
                </small>
              </div>
              <Ring score={best.score} />
            </div>
            <MiniWeek
              picks={best.picks}
              colorOf={colorOf}
              label="Semana de exemplo"
            />
          </div>
        </div>
      )}
    </section>
  );
}
