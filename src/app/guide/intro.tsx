import type { Section } from "../../engine/section";
import { plural } from "../../text/format";
import { MiniWeek } from "./week-grid";
import { Icon, Kicker, Ring, StepTitle, link, primary, quiet } from "./ui";

/** The first screen of the path: how many weeks fit, and a real one to look at. */
export function Intro({
  term,
  total,
  complete,
  best,
  courses,
  colorOf,
  onStart,
  onList,
  onImport,
}: {
  term: string;
  total: number | null;
  complete: boolean;
  best: { picks: readonly Section[]; score: number } | null;
  courses: number;
  colorOf: (course: string) => string;
  onStart: () => void;
  onList: () => void;
  onImport: () => void;
}) {
  return (
    <section className="grid items-center gap-5 md:grid-cols-2 md:gap-10 md:pt-6">
      <div className="space-y-4">
        <Kicker>Matrícula · {term}</Kicker>
        <StepTitle>Sua grade em cinco minutos.</StepTitle>
        <p className="text-[15px] leading-relaxed text-ink-muted md:text-[17px]">
          {total === null
            ? "Contando as grades…"
            : `Há ${complete ? "" : "pelo menos "}${plural(total, "grade", "grades")} sem choque de horário. Responda a três perguntas e leve os códigos das turmas para o SIGAA.`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            data-tour="guide"
            onClick={onStart}
            disabled={total === null || total === 0}
            className={`${primary} md:min-h-[3.25rem] md:text-base`}
          >
            Começar
            <Icon name="arrow" />
          </button>
          <button type="button" onClick={onList} className={link}>
            Ver melhores grades
          </button>
        </div>
        <button type="button" onClick={onImport} className={quiet}>
          <Icon name="list" />
          Importar histórico ou buscar disciplinas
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
                  {plural(courses, "disciplina", "disciplinas")} · Sem conflitos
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
