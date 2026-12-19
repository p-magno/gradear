"use client";

import { useMemo, useRef, useState } from "react";
import type { OfferedCourse, Offering } from "../../adapters/unb/offering";
import type { Reviews } from "../../adapters/unb/reviews";
import { type Context, NO_CONTEXT } from "../../criteria/criteria";
import type { Candidate } from "../../engine/generate";
import type { PlanRequest } from "../../planner/plan";
import { relevantWeights, weightsFromTiers } from "../../scoring/weights";
import { OfflineNotice } from "../offline-notice";
import { SITE_DESCRIPTION, SITE_NAME } from "../site";
import type { Choices } from "./choices";
import { Compare } from "./compare";
import { CoursePicker } from "./course-picker";
import { ExportButtons } from "./export-buttons";
import { plural } from "../../text/format";
import { Priorities } from "./priorities";
import { ScheduleList, scheduleKey } from "./schedule-list";
import { ScoreBreakdown } from "./score";
import { SectionDetails } from "./section-details";
import { useChoices } from "./use-choices";
import { TranscriptPanel } from "./transcript-panel";
import { useRecord } from "./use-transcript";
import { useTerm } from "./use-term";
import { usePlan } from "./use-plan";
import { Week } from "./week";

const KEPT = 20;
const MAX_CREDITS = 32;
const WIDE = "(min-width: 1280px)";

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
        {state.status === "ready" && (
          <OfflineNotice collectedAt={state.offering.collectedAt} />
        )}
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
            reviewsPublished={state.reviewsPublished}
            spawn={spawn}
          />
        )}
      </main>
    </>
  );
}

/** The data the Criteria need, only about what the student is choosing from. */
function contextFor(
  candidates: readonly Candidate[],
  { ratings, difficulty }: Reviews,
  { avoid, shift }: Choices,
): Context {
  const professors = new Set(
    candidates.flatMap((c) => c.sections.flatMap((s) => s.professors)),
  );
  const codes = new Set(candidates.map(({ code }) => code));
  return {
    ...NO_CONTEXT,
    avoid,
    shift,
    ratings: new Map([...ratings].filter(([name]) => professors.has(name))),
    difficulty: new Map([...difficulty].filter(([code]) => codes.has(code))),
  };
}

function Workspace({
  offering,
  reviews,
  reviewsPublished,
  spawn,
}: {
  offering: Offering;
  reviews: Reviews;
  reviewsPublished: boolean;
  spawn?: () => Worker;
}) {
  const [choices, choose] = useChoices();
  const [record, saveRecord] = useRecord();
  const [selected, setSelected] = useState<string | null>(null);
  const [comparing, setComparing] = useState<readonly string[]>([]);
  const detail = useRef<HTMLDivElement>(null);
  const { wanted, avoid, tiers, shift, pinned, favourites } = choices;

  const request = useMemo<PlanRequest | null>(() => {
    const byCode = new Map(offering.courses.map((c) => [c.code, c]));
    const passed = new Set(record.passed);
    const offered = wanted.filter(
      ({ code }) => byCode.has(code) && !passed.has(code),
    );
    if (offered.length === 0) return null;
    const candidates = offered.map(({ code }) => {
      const course = byCode.get(code) as OfferedCourse;
      const pin = course.sections.filter(({ id }) => id === pinned[code]);
      return pin.length > 0 ? { ...course, sections: pin } : course;
    });
    const context = contextFor(candidates, reviews, choices);
    return {
      candidates,
      credits: { min: 1, max: MAX_CREDITS },
      required: offered.filter((w) => w.required).map((w) => w.code),
      keep: KEPT,
      weights: relevantWeights(weightsFromTiers(tiers), context),
      context,
    };
  }, [offering, reviews, choices, wanted, pinned, tiers, record]);
  const { plan, searching, failed } = usePlan(request, spawn);
  const names = useMemo(
    () => new Map(offering.courses.map(({ code, name }) => [code, name])),
    [offering],
  );

  const schedules = plan?.schedules ?? [];
  const open =
    schedules.find((s) => scheduleKey(s) === selected) ?? schedules[0];
  const liked = new Set(favourites);
  const offeredCodes = new Set(offering.courses.map(({ code }) => code));
  const missing = wanted.filter(({ code }) => !offeredCodes.has(code));
  const shown = new Set(schedules.map(scheduleKey));
  const hiddenFavourites = favourites.filter((key) => !shown.has(key)).length;
  const compared = comparing.flatMap(
    (key) => schedules.find((s) => scheduleKey(s) === key) ?? [],
  );

  function select(key: string) {
    setSelected(key);
    // On a phone the week is above the list, out of sight: take the student there.
    if (!window.matchMedia?.(WIDE).matches) {
      detail.current?.scrollIntoView?.({ block: "start" });
      detail.current?.focus({ preventScroll: true });
    }
  }

  return (
    <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,22rem)_minmax(0,1fr)]">
      <div className="space-y-8">
        <CoursePicker
          courses={offering.courses}
          wanted={wanted}
          passed={record.passed}
          onChange={(next) => choose({ wanted: next })}
        />
        <TranscriptPanel
          record={record}
          courses={offering.courses}
          wanted={wanted.map(({ code }) => code)}
          onRecord={saveRecord}
          onAdd={(codes) =>
            choose({
              wanted: [
                ...wanted,
                ...codes.map((code) => ({ code, required: false })),
              ],
            })
          }
        />
        <Priorities
          tiers={tiers}
          shift={shift}
          context={request?.context ?? { ...NO_CONTEXT, avoid, shift }}
          onTiers={(next) => choose({ tiers: next })}
          onShift={(next) => choose({ shift: next })}
        />
      </div>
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
        {missing.length > 0 && (
          <p
            role="alert"
            className="mt-3 rounded-card bg-mid-soft p-3 text-sm text-mid"
          >
            Sem turma em {offering.term}:{" "}
            {missing.map(({ code }) => code).join(", ")}. Essas disciplinas
            ficam fora de todas as grades.
          </p>
        )}
        {hiddenFavourites > 0 && !searching && (
          <p className="mt-2 text-sm text-ink-muted">
            {plural(
              hiddenFavourites,
              "favorita não está",
              "favoritas não estão",
            )}{" "}
            entre as {KEPT} melhores com as escolhas de agora.
          </p>
        )}
        {request && !searching && plan && plan.found === 0 && (
          <div className="mt-3 rounded-card border border-line bg-surface p-4">
            {Object.keys(pinned).length > 0 && (
              <button
                type="button"
                onClick={() => choose({ pinned: {} })}
                className="mb-3 min-h-11 rounded-control bg-accent px-3 text-sm font-medium text-on-accent md:min-h-9"
              >
                Soltar as turmas fixadas
              </button>
            )}
            {plan.drops.length === 0 ? (
              <p>Nem tirando uma obrigatória aparece grade.</p>
            ) : (
              <>
                <p className="font-medium">
                  Se uma destas virar “Se couber”, aparecem grades:
                </p>
                <ul className="mt-2 space-y-2">
                  {plan.drops.map(({ course, found }) => (
                    <li key={course}>
                      <button
                        type="button"
                        onClick={() =>
                          choose({
                            wanted: wanted.map((w) =>
                              w.code === course ? { ...w, required: false } : w,
                            ),
                          })
                        }
                        className="min-h-11 rounded-control border border-line-strong px-3 text-sm md:min-h-9"
                      >
                        {names.get(course)} ({plural(found, "grade", "grades")})
                      </button>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>
        )}
        {failed && (
          <p
            className="mt-3 rounded-card bg-bad-soft p-4 text-bad"
            role="alert"
          >
            A busca falhou. Tire uma disciplina e tente de novo.
          </p>
        )}
        {compared.length > 1 && (
          <Compare
            schedules={compared}
            names={names}
            onClose={() => setComparing([])}
          />
        )}
        {compared.length === 1 && (
          <p role="status" className="mt-3 text-sm">
            Marque mais uma grade para comparar.
          </p>
        )}
        {open && (
          <div
            aria-busy={searching}
            className="mt-4 grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]"
          >
            <ScheduleList
              schedules={[...schedules].sort(
                (a, b) =>
                  Number(liked.has(scheduleKey(b))) -
                  Number(liked.has(scheduleKey(a))),
              )}
              names={names}
              selected={scheduleKey(open)}
              liked={liked}
              comparing={compared.map(scheduleKey)}
              onSelect={select}
              onCompare={(key) => setComparing(toggled(comparing, key))}
            />
            <div
              ref={detail}
              tabIndex={-1}
              aria-label="Grade aberta"
              role="region"
              className="order-first scroll-mt-4 space-y-6 rounded-card border border-line bg-surface p-4 xl:order-none"
            >
              <div className="flex flex-wrap gap-2">
                <FavouriteButton
                  on={liked.has(scheduleKey(open))}
                  onToggle={() =>
                    choose({
                      favourites: toggled(favourites, scheduleKey(open)),
                    })
                  }
                />
                <ExportButtons
                  disabled={searching}
                  picks={open.picks}
                  names={names}
                  term={offering.term}
                />
              </div>
              <Week
                picks={open.picks}
                names={names}
                avoid={avoid}
                onAvoid={(next) => choose({ avoid: next })}
              />
              <SectionDetails
                picks={open.picks}
                names={names}
                reviews={reviews}
                reviewsPublished={reviewsPublished}
                pinned={pinned}
                onPin={(course, id) =>
                  choose({ pinned: pinnedWith(pinned, course, id) })
                }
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

function toggled(list: readonly string[], item: string): string[] {
  return list.includes(item)
    ? list.filter((other) => other !== item)
    : [...list, item];
}

/** Pins a Section, or lets it go when it is already the pinned one. */
function pinnedWith(
  pinned: Choices["pinned"],
  course: string,
  id: string,
): Choices["pinned"] {
  const { [course]: current, ...others } = pinned;
  return current === id ? others : { ...others, [course]: id };
}

function FavouriteButton({
  on,
  onToggle,
}: {
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onToggle}
      className={`min-h-11 rounded-control border px-3 text-sm font-medium md:min-h-9 ${on ? "border-accent bg-accent-soft" : "border-line-strong"}`}
    >
      <span aria-hidden>{on ? "★" : "☆"}</span> Favorita
    </button>
  );
}

function summary(found: number, shown: number): string {
  if (found === 0) {
    return "Nenhuma grade possível com todas as obrigatórias.";
  }
  const possible = plural(found, "grade possível", "grades possíveis");
  return found > shown
    ? `${possible}. Estas são as ${shown} melhores.`
    : `${possible}.`;
}
