"use client";

import { useEffect, useRef, useState } from "react";
import { travelMinutes } from "../../adapters/unb/campus";
import type { Section } from "../../engine/section";
import { backupsFor } from "../../planner/backups";
import type { PlanRequest } from "../../planner/plan";
import {
  describePlace,
  describeSeatsDay,
  describeTimes,
  plural,
} from "../../text/format";

const BUTTON =
  "min-h-11 shrink-0 rounded-control border border-line-strong px-3 text-sm font-medium whitespace-nowrap hover:bg-surface-2 md:min-h-9";

/** For each Section, what to take if it fills up; nothing changes before the student confirms. */
export function Backups({
  picks,
  request,
  names,
  score,
  home,
  pinned = {},
  onSwap,
  onList,
}: {
  picks: readonly Section[];
  request: PlanRequest;
  names: ReadonlyMap<string, string>;
  score: number;
  /** The campus the student studies at; a Section elsewhere may have reserved seats. */
  home: string;
  /** By Course, the Section that stays, granted or chosen: it has no plan B. */
  pinned?: Readonly<Record<string, string>>;
  onSwap: (picks: Section[]) => void;
  onList: () => void;
}) {
  const [asked, ask] = useState<number | null>(null);
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (asked !== null) panel.current?.focus();
  }, [asked]);
  const backups = backupsFor(picks, request, travelMinutes);
  const name = (section: Section) =>
    names.get(section.course) ?? section.course;
  const chosen = asked === null ? null : backups[asked];
  return (
    <section aria-labelledby="backups-title" className="space-y-3">
      <h3 id="backups-title" className="text-xl font-bold">
        Plano B por turma
      </h3>
      <p className="text-sm text-ink-muted">
        Se uma turma encher na matrícula, veja o que entra no lugar dela.
      </p>
      <ul className="grid gap-2 md:grid-cols-2">
        {picks.map((section) => (
          <li
            key={`${section.course}-${section.id}`}
            className="flex items-center justify-between gap-3 rounded-card border border-line bg-surface p-3 text-sm"
          >
            <span>
              <b className="block">{name(section)}</b>
              <span className="text-ink-muted">Turma {section.id}</span>
            </span>
            {pinned[section.course] === section.id ? (
              <span className="text-ink-muted">Fixada</span>
            ) : (
              <button
                type="button"
                className={BUTTON}
                aria-label={`Plano B para ${name(section)}`}
                onClick={() => ask(picks.indexOf(section))}
              >
                Plano B
              </button>
            )}
          </li>
        ))}
      </ul>
      {chosen && (
        <div
          ref={panel}
          role="dialog"
          tabIndex={-1}
          aria-label={`Plano B · ${name(chosen.section)}`}
          onKeyDown={(e) => e.key === "Escape" && ask(null)}
          className="space-y-3 rounded-card border border-line-strong bg-surface p-4 text-sm shadow-lg"
        >
          <h4 className="text-lg font-bold">
            Plano B · {name(chosen.section)}
          </h4>
          {chosen.backup === null ? (
            <>
              <p>
                <b>Sem troca direta.</b> Nenhuma outra turma de{" "}
                {name(chosen.section)} tem vaga e cabe sem mudar as demais.
                Compare outras combinações.
              </p>
              <button type="button" className="primary" onClick={onList}>
                Ver outras grades
              </button>
            </>
          ) : (
            <>
              <p>
                Sai a turma {chosen.section.id} ·{" "}
                {describeTimes(chosen.section)}
              </p>
              <p>
                <b>
                  Entra a turma {chosen.backup.id} ·{" "}
                  {describeTimes(chosen.backup)}
                </b>
                <small className="block text-ink-muted">
                  {chosen.backup.seats &&
                    `${plural(
                      Math.max(
                        0,
                        chosen.backup.seats.offered - chosen.backup.seats.taken,
                      ),
                      "vaga livre",
                      "vagas livres",
                    )}${describeSeatsDay(chosen.backup.seats.at)} · `}
                  {describePlace(chosen.backup)}
                  {chosen.backup.campus !== home &&
                    chosen.backup.campus !== "unknown" &&
                    ". Pode haver vagas reservadas: confira no SIGAA"}
                </small>
              </p>
              <p>
                Nota {Math.round(score)} → {Math.round(chosen.score ?? 0)}.{" "}
                {describeTimes(chosen.backup) === describeTimes(chosen.section)
                  ? "A semana fica igual: é no mesmo horário."
                  : "As outras turmas continuam."}
              </p>
              <button
                type="button"
                className="primary"
                onClick={() => {
                  const backup = chosen.backup as Section;
                  onSwap(picks.map((s) => (s === chosen.section ? backup : s)));
                  ask(null);
                }}
              >
                Trocar para a turma {chosen.backup.id}
              </button>
            </>
          )}
          <button type="button" className={BUTTON} onClick={() => ask(null)}>
            Fechar
          </button>
        </div>
      )}
    </section>
  );
}
