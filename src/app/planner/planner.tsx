"use client";

import { useMemo, useRef, useState } from "react";
import type { Offering } from "../../adapters/unb/offering";
import type { Reviews } from "../../adapters/unb/reviews";
import { type CriterionId, NO_CONTEXT } from "../../criteria/criteria";
import { EMPTY_WEEK } from "../../engine/week-mask";
import type { PlanRequest } from "../../planner/plan";
import {
  type Tier,
  relevantWeights,
  weightsFromTiers,
} from "../../scoring/weights";
import { SITE_DESCRIPTION, SITE_NAME } from "../site";
import { CoursePicker, type Wanted } from "./course-picker";
import { plural } from "./format";
import { ScheduleList, scheduleKey } from "./schedule-list";
import { SectionDetails } from "./section-details";
import { ScoreBreakdown } from "./score";
import { useTerm } from "./use-term";
import { usePlan } from "./use-plan";
import { Week } from "./week";

const KEPT = 20;
const MAX_CREDITS = 32;
/** Where the priority list starts; what has no data yet does not count. */
const STARTING_TIERS: Partial<Record<CriterionId, Tier>> = {
  noWeekend: "S",
  professorRating: "S",
  avoidedSlots: "S",
  freeLunch: "A",
  fewGaps: "A",
  freeDays: "A",
  shortRuns: "B",
  compactDays: "B",
  seatsLeft: "C",
  difficultyBalance: "C",
};

export function Planner({ spawn }: { spawn?: () => Worker }) {
  const state = useTerm();
  return (
    <>
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex max-w-7xl items-center gap-2 px-4 py-3 md:px-6">
          <h1 className="text-xl font-bold tracking-tight">{SITE_NAME}</h1>
          {state.status === "ready" && (
            <>
              <span className="rounded-full bg-surface-2 px-3 py-1 text-xs font-medium tabular-nums">
                {state.offering.term}
              </span>
              {state.sample && (
                <span className="rounded-full border border-dashed border-mid bg-mid-soft px-3 py-1 text-xs font-medium text-mid">
                  dados de exemplo
                </span>
              )}
            </>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 md:px-6">
        <p className="max-w-2xl text-ink-muted">{SITE_DESCRIPTION}</p>
        {state.status === "loading" && (
          <p className="mt-6" role="status">
            Carregando as turmas…
          </p>
        )}
        {state.status === "failed" && (
          <p
            className="mt-6 rounded-card bg-bad-soft p-4 text-bad"
            role="alert"
          >
            Não foi possível carregar as turmas. Confira a internet e recarregue
            a página.
          </p>
        )}
        {state.status === "ready" && (
          <Workspace
            offering={state.offering}
            reviews={state.reviews}
            spawn={spawn}
          />
        )}
      </main>
    </>
  );
}

function Workspace({
  offering,
  reviews,
  spawn,
}: {
  offering: Offering;
  reviews: Reviews;
  spawn?: () => Worker;
}) {
  const [wanted, setWanted] = useState<readonly Wanted[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [avoid, setAvoid] = useState(EMPTY_WEEK);
  const detail = useRef<HTMLDivElement>(null);

  const request = useMemo<PlanRequest | null>(() => {
    if (wanted.length === 0) return null;
    const byCode = new Map(offering.courses.map((c) => [c.code, c]));
    const { ratings, difficulty } = reviews;
    const context = { ...NO_CONTEXT, avoid, ratings, difficulty };
    return {
      candidates: wanted.flatMap(({ code }) => byCode.get(code) ?? []),
      credits: { min: 1, max: MAX_CREDITS },
      required: wanted.filter((w) => w.required).map((w) => w.code),
      keep: KEPT,
      weights: relevantWeights(weightsFromTiers(STARTING_TIERS), context),
      context,
    };
  }, [avoid, offering, reviews, wanted]);
  const { plan, searching, failed } = usePlan(request, spawn);
  const names = useMemo(
    () => new Map(offering.courses.map(({ code, name }) => [code, name])),
    [offering],
  );

  const schedules = plan?.schedules ?? [];
  const open =
    schedules.find((s) => scheduleKey(s) === selected) ?? schedules[0];

  return (
    <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <CoursePicker
        courses={offering.courses}
        wanted={wanted}
        onChange={setWanted}
      />
      <section aria-labelledby="results-title">
        <h2 id="results-title" className="text-lg font-bold">
          Suas grades
        </h2>
        <p className="mt-1 text-sm text-ink-muted" role="status">
          {!request && "Escolha ao menos uma disciplina para ver as grades."}
          {request && searching && "Procurando as melhores grades…"}
          {request &&
            !searching &&
            plan &&
            summary(plan.found, schedules.length)}
        </p>
        {failed && (
          <p
            className="mt-3 rounded-card bg-bad-soft p-4 text-bad"
            role="alert"
          >
            A busca falhou. Tire uma disciplina e tente de novo.
          </p>
        )}
        {open && (
          <div
            className={`mt-4 grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)] ${searching ? "opacity-60" : ""}`}
          >
            <ScheduleList
              schedules={schedules}
              names={names}
              selected={scheduleKey(open)}
              onSelect={(key) => {
                setSelected(key);
                // On a phone the week is above the list, out of sight.
                detail.current?.scrollIntoView?.({ block: "nearest" });
              }}
            />
            <div
              ref={detail}
              className="order-first scroll-mt-4 space-y-6 rounded-card border border-line bg-surface p-4 xl:order-none"
            >
              <Week
                picks={open.picks}
                names={names}
                avoid={avoid}
                onAvoid={setAvoid}
              />
              <SectionDetails
                picks={open.picks}
                names={names}
                reviews={reviews}
              />
              <div>
                <h3 className="font-semibold">
                  De onde vem a nota {Math.round(open.score)}
                </h3>
                <ScoreBreakdown parts={open.parts} />
              </div>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}

function summary(found: number, shown: number): string {
  if (found === 0) {
    return "Nenhuma grade possível com todas as obrigatórias. Marque alguma como “Se couber” ou tire uma.";
  }
  const possible = plural(found, "grade possível", "grades possíveis");
  return found > shown
    ? `${possible}. Estas são as ${shown} melhores.`
    : `${possible}.`;
}
