"use client";

import { useMemo, useRef, useState } from "react";
import { KNOWN_CAMPUSES, inCampuses } from "../../adapters/unb/campus";
import type { OfferedCourse, Offering } from "../../adapters/unb/offering";
import type { Reviews } from "../../adapters/unb/reviews";
import { type Context, CRITERIA, NO_CONTEXT } from "../../criteria/criteria";
import { factsOf } from "../../criteria/facts";
import type { Candidate } from "../../engine/generate";
import { type Plan, type PlanRequest, scheduleOf } from "../../planner/plan";
import { twinsOf, withSections } from "../../planner/same-times";
import {
  CRITERION_IDS,
  relevantWeights,
  weightsFromTiers,
} from "../../scoring/weights";
import type { Values } from "../../scoring/duels";
import { OfflineNotice } from "../offline-notice";
import { SITE_DESCRIPTION } from "../site";
import type { Choices, Panel } from "./choices";
import { Compare } from "./compare";
import { CoursePicker } from "./course-picker";
import { ExportButtons } from "./export-buttons";
import { campusName, describeTimes, plural } from "../../text/format";
import { Duel, type DuelOption } from "./duel";
import { Quiz } from "./quiz";
import { Priorities } from "./priorities";
import { ScheduleList, scheduleKey } from "./schedule-list";
import { Brand, Navigation, MobileTabs } from "./navigation";
import { ScorePanel } from "./score";
import { SectionDetails } from "./section-details";
import { useChoices } from "./use-choices";
import { TranscriptPanel } from "./transcript-panel";
import { useRecord } from "./use-transcript";
import { useTerm } from "./use-term";
import { usePlan } from "./use-plan";
import { Week } from "./week";

const KEPT = 20;
const MAX_CREDITS = 32;

export function Planner({ spawn }: { spawn?: () => Worker }) {
  const state = useTerm();
  if (state.status === "ready") return <Workspace {...state} spawn={spawn} />;
  return (
    <main className="mx-auto w-full max-w-xl flex-1 py-8">
      <Brand />
      {state.status === "loading" ? (
        <p
          role="status"
          className="mx-4 mt-4 rounded-card border border-line bg-surface p-5"
        >
          Carregando as turmas…
        </p>
      ) : (
        <p
          role="alert"
          className="mx-4 mt-4 rounded-card border border-bad bg-bad-soft p-5 text-bad"
        >
          Não foi possível carregar as turmas. Confira a internet e recarregue a
          página.
        </p>
      )}
    </main>
  );
}

/** The data the Criteria need, only about what the student is choosing from. */
function contextFor(
  candidates: readonly Candidate[],
  { ratings, difficulty }: Reviews,
  { avoid, shift }: Pick<Choices, "avoid" | "shift">,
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
  sample,
  spawn,
}: {
  offering: Offering;
  reviews: Reviews;
  reviewsPublished: boolean;
  sample: boolean;
  spawn?: () => Worker;
}) {
  const [choices, choose] = useChoices();
  const [record, saveRecord] = useRecord();
  const [comparing, setComparing] = useState<readonly string[]>([]);
  const title = useRef<HTMLHeadingElement>(null);
  const {
    wanted,
    avoid,
    tiers,
    shift,
    pinned,
    favourites,
    campuses,
    selected,
  } = choices;
  const panel = choices.panel ?? (wanted.length ? "week" : "courses");

  const request = useMemo<PlanRequest | null>(() => {
    const byCode = new Map(offering.courses.map((c) => [c.code, c]));
    const passed = new Set(record.passed);
    const offered = wanted.filter(
      ({ code }) => byCode.has(code) && !passed.has(code),
    );
    if (offered.length === 0) return null;
    const candidates = offered.flatMap(({ code }) => {
      const course = byCode.get(code) as OfferedCourse;
      const sections = inCampuses(course.sections, campuses);
      // No section at an accepted campus: the course stays out and the picker says why.
      if (sections.length === 0) return [];
      const pin = sections.filter(({ id }) => id === pinned[code]);
      return [{ ...course, sections: pin.length > 0 ? pin : sections }];
    });
    if (candidates.length === 0) return null;
    const context = contextFor(candidates, reviews, { avoid, shift });
    return {
      candidates,
      credits: { min: 1, max: MAX_CREDITS },
      // A required course with no section at an accepted campus stays required: no grade.
      required: offered.filter((w) => w.required).map((w) => w.code),
      keep: KEPT,
      weights: relevantWeights(weightsFromTiers(tiers), context),
      context,
    };
  }, [
    offering,
    reviews,
    avoid,
    shift,
    wanted,
    pinned,
    tiers,
    record,
    campuses,
  ]);
  const { plan, searching, failed } = usePlan(request, spawn);
  const names = useMemo(
    () => new Map(offering.courses.map(({ code, name }) => [code, name])),
    [offering],
  );

  // The last plan stays on screen while a new one is searched: never with a turned-away campus.
  const schedules = useMemo(() => {
    const offered = request?.candidates.flatMap((c) => c.sections) ?? [];
    const named = [...(selected ? [selected] : []), ...favourites].map(
      (key) => new Set(key.split("+")),
    );
    return (plan?.schedules ?? [])
      .filter(({ picks }) =>
        picks.every(
          ({ campus }) => campus === "unknown" || campuses.includes(campus),
        ),
      )
      .map((schedule) => {
        // The search tries one section of each time; the student may have chosen another.
        for (const keys of named) {
          const picks = withSections(schedule.picks, keys, offered);
          if (picks && request) return scheduleOf(picks, request);
        }
        return schedule;
      });
  }, [plan, campuses, request, selected, favourites]);
  const [helper, setHelper] = useState<Helper | null>(null);
  /** Only computed while a duel is open: twelve schedules, twelve criteria each. */
  const duelOptions = useMemo<DuelOption[]>(() => {
    if (helper !== "duel" || !request) return [];
    return schedules.slice(0, DUEL_POOL).map((s) => {
      const facts = factsOf(s.picks);
      return {
        key: scheduleKey(s),
        score: s.score,
        summary: `Nota ${Math.round(s.score)} · aulas ${s.picks.map(describeTimes).join(" · ")}`,
        values: Object.fromEntries(
          CRITERION_IDS.map((id) => [
            id,
            CRITERIA[id].measure(facts, request.context),
          ]),
        ) as Values,
      };
    });
  }, [helper, request, schedules]);
  const open =
    schedules.find((s) => scheduleKey(s) === selected) ?? schedules[0];
  const liked = new Set(favourites);
  const offeredCodes = new Set(offering.courses.map(({ code }) => code));
  const missing = wanted.filter(({ code }) => !offeredCodes.has(code));
  const byCode = new Map(offering.courses.map((c) => [c.code, c]));
  const stranded = wanted.filter(({ code }) => {
    const course = byCode.get(code);
    return (
      course &&
      !record.passed.includes(code) &&
      inCampuses(course.sections, campuses).length === 0
    );
  });
  const elsewhere = KNOWN_CAMPUSES.filter(
    (campus) =>
      !campuses.includes(campus) &&
      stranded.some(({ code }) =>
        byCode.get(code)?.sections.some((s) => s.campus === campus),
      ),
  );
  /** Turning a campus away lets go of the sections pinned there. */
  function chooseCampuses(next: string[]) {
    const kept = Object.fromEntries(
      Object.entries(pinned).filter(([code, id]) => {
        const held = byCode
          .get(code)
          ?.sections.find((section) => section.id === id);
        return !held || inCampuses([held], next).length > 0;
      }),
    );
    choose({ campuses: next, pinned: kept });
  }
  const shown = new Set(schedules.map(scheduleKey));
  const hiddenFavourites = favourites.filter((key) => !shown.has(key)).length;
  const compared = comparing.flatMap(
    (key) => schedules.find((s) => scheduleKey(s) === key) ?? [],
  );

  function go(next: Panel, key = selected) {
    choose({ panel: next, selected: key });
    title.current?.focus({ preventScroll: true });
    document.documentElement.scrollTop = 0;
  }

  const rank = open ? schedules.indexOf(open) + 1 : 0;
  const titles = {
    courses: "Escolha as disciplinas",
    schedules: "Suas grades",
    week: open ? `Semana da grade #${rank}` : "Sua semana",
    compare:
      compared.length > 1
        ? `Comparar ${compared.length} grades`
        : "Comparar grades",
    priorities: "Suas prioridades",
    history: "Histórico escolar",
  };
  const needsCourses =
    (!request || failed) &&
    (panel === "week" || panel === "schedules" || panel === "compare");

  return (
    <div className="planner-shell" data-score={!!open}>
      <Navigation
        term={offering.term}
        sample={sample}
        active={panel}
        go={go}
        counts={{
          courses: wanted.length,
          schedules: searching ? undefined : (plan?.found ?? 0),
          compare: compared.length,
        }}
        favourites={favourites.length}
      />
      <div className="mx-auto grid w-full max-w-[1120px] min-w-0 content-start items-start gap-6 px-4 py-4 md:px-6 lg:grid-cols-[minmax(0,1fr)_19rem] lg:py-6 xl:grid-cols-[minmax(0,1fr)_21rem]">
        <main
          className="min-w-0 space-y-4"
          aria-labelledby="panel-title"
          aria-busy={searching}
        >
          <div>
            <div className="flex items-center justify-between gap-2">
              <h2
                id="panel-title"
                ref={title}
                tabIndex={-1}
                className="text-[21px] leading-tight font-bold tracking-tight lg:text-2xl"
              >
                {titles[panel]}
              </h2>
              {open && panel === "week" && (
                <FavouriteButton
                  on={liked.has(scheduleKey(open))}
                  onToggle={() =>
                    choose({
                      favourites: toggled(favourites, scheduleKey(open)),
                    })
                  }
                />
              )}
            </div>
            <p className="mt-1 text-sm text-ink-muted" role="status">
              {!request &&
                (stranded.length > 0
                  ? "Nenhuma grade possível: falta turma no campus aceito."
                  : "Escolha ao menos uma disciplina para ver as grades.")}
              {request && searching && "Procurando as melhores grades…"}
              {request && !searching && plan && summary(plan, schedules.length)}
            </p>
            <OfflineNotice collectedAt={offering.collectedAt} />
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
            {stranded.length > 0 && (
              <div
                role="alert"
                className="mt-3 rounded-card bg-mid-soft p-3 text-sm text-mid"
              >
                <p>
                  Sem turma no campus aceito:{" "}
                  {stranded.map(({ code }) => code).join(", ")}.{" "}
                  {stranded.some((w) => w.required)
                    ? "Enquanto houver uma obrigatória assim, não há grade."
                    : "Essas disciplinas ficam fora das grades."}
                </p>
                {elsewhere.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {elsewhere.map((campus) => (
                      <button
                        key={campus}
                        type="button"
                        onClick={() =>
                          chooseCampuses(
                            KNOWN_CAMPUSES.filter(
                              (other) =>
                                other === campus || campuses.includes(other),
                            ),
                          )
                        }
                        className="min-h-11 rounded-control border border-line-strong bg-surface px-3 text-ink md:min-h-9"
                      >
                        Aceitar {campusName(campus)}
                      </button>
                    ))}
                  </div>
                )}
              </div>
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
            {request && !searching && plan?.complete && plan.found === 0 && (
              <div className="mt-3 rounded-card border border-bad bg-bad-soft p-4">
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
                                  w.code === course
                                    ? { ...w, required: false }
                                    : w,
                                ),
                              })
                            }
                            className="min-h-11 rounded-control border border-line-strong bg-surface px-3 text-sm md:min-h-9"
                          >
                            {names.get(course)} (
                            {plural(found, "grade", "grades")})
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
                className="mt-3 rounded-card border border-bad bg-bad-soft p-4 text-bad"
                role="alert"
              >
                A busca falhou. Tire uma disciplina e tente de novo.
              </p>
            )}

            {needsCourses && (
              <button
                type="button"
                className="primary mt-4"
                onClick={() => go("courses")}
              >
                Escolher disciplinas
              </button>
            )}
          </div>

          <div hidden={panel !== "courses"}>
            <CoursePicker
              courses={offering.courses}
              wanted={wanted}
              passed={record.passed}
              accepted={campuses}
              onChange={(next) => choose({ wanted: next, panel: "courses" })}
              onCampuses={chooseCampuses}
            />

            {open && (
              <button
                type="button"
                className="primary mt-4 w-full"
                onClick={() => go("schedules")}
              >
                Ver as melhores grades →
              </button>
            )}
          </div>
          <div
            hidden={panel !== "history"}
            className="rounded-card border border-line bg-surface p-4"
          >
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
          </div>
          <div hidden={panel !== "priorities"} className="space-y-4">
            <PriorityHelpers
              helper={helper}
              canDuel={schedules.length > 1}
              onHelper={setHelper}
            />
            {helper === "quiz" && (
              <Quiz
                onClose={() => setHelper(null)}
                onApply={(next, nextShift) => {
                  choose({ tiers: next, shift: nextShift });
                  setHelper(null);
                }}
              />
            )}
            {helper === "duel" && (
              <Duel
                options={duelOptions}
                tiers={tiers}
                onApply={(next) => choose({ tiers: next })}
                onClose={() => setHelper(null)}
              />
            )}
            <Priorities
              tiers={tiers}
              shift={shift}
              context={request?.context ?? { ...NO_CONTEXT, avoid, shift }}
              onTiers={(next) => choose({ tiers: next })}
              onShift={(next) => choose({ shift: next })}
            />
          </div>
          {open && (
            <div hidden={panel !== "schedules"}>
              {compared.length > 0 && (
                <div
                  className="sticky top-2 z-10 mb-3 flex items-center justify-between gap-3 rounded-control border border-line bg-surface px-3 py-2 text-sm shadow-sm"
                  role="status"
                >
                  {compared.length === 1 ? (
                    "Marque mais uma grade para comparar."
                  ) : (
                    <>
                      <span>{compared.length} de 3 selecionadas</span>
                      <button
                        type="button"
                        className="primary"
                        onClick={() => go("compare")}
                      >
                        Comparar grades
                      </button>
                    </>
                  )}
                </div>
              )}
              <ScheduleList
                schedules={schedules}
                names={names}
                selected={scheduleKey(open)}
                liked={liked}
                comparing={compared.map(scheduleKey)}
                onSelect={(key) => go("week", key)}
                onCompare={(key) => setComparing(toggled(comparing, key))}
              />
            </div>
          )}
          {open &&
            panel === "compare" &&
            (compared.length > 1 ? (
              <Compare
                schedules={compared}
                ranked={schedules}
                names={names}
                onClose={() => {
                  setComparing([]);
                  go("schedules");
                }}
              />
            ) : (
              <div className="rounded-card border border-line bg-surface p-5">
                <p className="mb-4">
                  {compared.length
                    ? "Marque mais uma grade para comparar."
                    : "Marque duas ou três grades para ver o que muda nas turmas e na nota."}
                </p>
                <button
                  type="button"
                  className="primary"
                  onClick={() => go("schedules")}
                >
                  Escolher grades
                </button>
              </div>
            ))}
          {open && (
            <div
              hidden={panel !== "week"}
              role="region"
              aria-label="Grade aberta"
              className="space-y-4"
            >
              <div className="rounded-card border border-line bg-surface p-3 md:p-4">
                <Week
                  picks={open.picks}
                  names={names}
                  avoid={avoid}
                  onAvoid={(next) => choose({ avoid: next })}
                />
              </div>
              <ExportButtons
                disabled={searching}
                picks={open.picks}
                names={names}
                term={offering.term}
              />
              <div className="rounded-card border border-line bg-surface p-4">
                <SectionDetails
                  picks={open.picks}
                  names={names}
                  reviews={reviews}
                  reviewsPublished={reviewsPublished}
                  pinned={pinned}
                  twins={(section) =>
                    twinsOf(
                      section,
                      request?.candidates.flatMap((c) => c.sections) ?? [],
                    )
                  }
                  onPin={(course, id) =>
                    choose({ pinned: pinnedWith(pinned, course, id) })
                  }
                  onSwap={(section, twin) =>
                    choose({
                      selected: open.picks
                        .map((pick) => (pick === section ? twin : pick))
                        .map(({ course, id }) => `${course}-${id}`)
                        .join("+"),
                    })
                  }
                />
              </div>
            </div>
          )}
        </main>
        {open ? (
          <ScorePanel
            schedule={open}
            rank={rank}
            onPriorities={() => go("priorities")}
          />
        ) : (
          <aside className="rounded-card border border-line bg-surface p-5">
            <h3 className="font-semibold">Como funciona</h3>
            <p className="mt-2 text-sm text-ink-muted">{SITE_DESCRIPTION}</p>
            <p className="mt-3 text-sm text-ink-muted">
              Marque “Se couber” para ver também as grades sem aquela
              disciplina.
            </p>
          </aside>
        )}
      </div>
      <MobileTabs active={panel} go={go} />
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

function summary({ found, complete }: Plan, shown: number): string {
  if (!complete) {
    return found === 0
      ? "São combinações demais e nenhuma apareceu a tempo. Fixe uma turma ou tire uma disciplina."
      : `${plural(found, "grade vista", "grades vistas")}, e pode haver mais. Estas são as ${shown} melhores até aqui.`;
  }
  if (found === 0) {
    return "Nenhuma grade possível com todas as obrigatórias.";
  }
  const possible = plural(found, "grade possível", "grades possíveis");
  return found > shown
    ? `${possible}. Estas são as ${shown} melhores.`
    : `${possible}.`;
}

type Helper = "quiz" | "duel";
const DUEL_POOL = 12;

/** Two ways in to the priority list (ADR 0003): a quiz to start, duels to refine. */
function PriorityHelpers({
  helper,
  canDuel,
  onHelper,
}: {
  helper: Helper | null;
  canDuel: boolean;
  onHelper: (helper: Helper | null) => void;
}) {
  const style = (on: boolean) =>
    `min-h-11 rounded-control border px-4 text-sm font-medium transition-transform active:scale-[0.97] md:min-h-9 ${on ? "border-accent bg-accent-soft" : "border-line-strong hover:bg-surface-2"}`;
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        aria-pressed={helper === "quiz"}
        onClick={() => onHelper(helper === "quiz" ? null : "quiz")}
        className={style(helper === "quiz")}
      >
        Descobrir meu perfil
      </button>
      <button
        type="button"
        aria-pressed={helper === "duel"}
        disabled={!canDuel && helper !== "duel"}
        onClick={() => onHelper(helper === "duel" ? null : "duel")}
        className={`${style(helper === "duel")} disabled:opacity-50`}
      >
        Refinar com duelos
      </button>
      {!canDuel && helper !== "duel" && (
        <p className="w-full text-sm text-ink-muted">
          Os duelos aparecem quando houver pelo menos duas grades.
        </p>
      )}
    </div>
  );
}
