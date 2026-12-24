"use client";

import type { ComponentType } from "react";
import { KNOWN_CAMPUSES } from "../../adapters/unb/campus";
import { NO_CONTEXT } from "../../criteria/criteria";
import type { Plan } from "../../planner/plan";
import { twinsOf } from "../../planner/same-times";
import { CampusPanel } from "../entry/campus-panel";
import { DegreePanel } from "../entry/degree-panel";
import { EquivalentsPanel } from "../entry/equivalents-panel";
import { Start } from "../entry/start";
import { StillToTake } from "../entry/still-to-take";
import { Stepper } from "../path/stepper";
import { avoidedIn } from "../../planner/professors";
import { AvoidedNotice } from "../professors/avoided-notice";
import { LinkNotice } from "../professors/link-notice";
import { ProfessorsLink } from "../professors/professors-link";
import { ProfessorsPanel, hasChoice } from "../professors/professors-panel";
import { Guide } from "../guide/guide";
import { OfflineNotice } from "../offline-notice";
import { Ready } from "../result/ready";
import { Record as ScoreRecord } from "../result/record";
import type { Choices, Panel } from "./choices";
import { Compare } from "./compare";
import { CoursePicker } from "./course-picker";
import { ExportButtons } from "./export-buttons";
import { campusName, plural } from "../../text/format";
import { Priorities } from "./priorities";
import { ScheduleList, scheduleKey } from "./schedule-list";
import { BrandMark } from "./brand-mark";
import { Window } from "./window";
import { SectionDetails } from "./section-details";
import { TranscriptPanel } from "./transcript-panel";
import { useTerm } from "./use-term";
import { Week } from "./week";
import { KEPT, WorkspaceProvider, useWorkspace } from "./workspace";

export function Planner({ spawn }: { spawn?: () => Worker }) {
  const state = useTerm();
  if (state.status === "ready") {
    return (
      <WorkspaceProvider term={state} spawn={spawn}>
        <Panels />
      </WorkspaceProvider>
    );
  }
  return (
    <main className="mx-auto my-8 w-full max-w-xl rounded-[25px] bg-surface p-6 shadow-[var(--shadow-window)]">
      <h1 className="flex items-center gap-2 text-2xl font-extrabold tracking-tight">
        <BrandMark className="size-9" />
        Gradear
      </h1>
      {state.status === "loading" ? (
        <p role="status" className="mt-4 rounded-card border border-line p-5">
          Carregando as turmas…
        </p>
      ) : (
        <p
          role="alert"
          className="mt-4 rounded-card border border-bad bg-bad-soft p-5 text-bad"
        >
          Não foi possível carregar as turmas. Confira a internet e recarregue a
          página.
        </p>
      )}
    </main>
  );
}

/** Panels that bring their own title and layout, each in its own folder. */
const OWN_PANELS: Partial<Record<Panel, ComponentType>> = {
  start: Start,
  guide: Guide,
  ready: Ready,
  campus: CampusPanel,
  equivalents: EquivalentsPanel,
  degree: DegreePanel,
  professors: ProfessorsPanel,
};

/** The guided path has a funnel of its own, so the stops are not said twice there. */
const STEPPED: readonly Panel[] = [
  "start",
  "degree",
  "courses",
  "professors",
  "ready",
];

/** What keeps schedules from appearing, and the way out; the guided path shows it too. */
function Notices() {
  const {
    offering,
    choices,
    choose,
    names,
    request,
    plan,
    searching,
    failed,
    hiddenFavourites,
    missing,
    stranded,
    crowded,
    elsewhere,
    chooseCampuses,
  } = useWorkspace();
  const { wanted, pinned, campuses } = choices;
  return (
    <>
      {missing.length > 0 && (
        <p
          role="alert"
          className="mt-3 rounded-card bg-mid-soft p-3 text-sm text-mid"
        >
          Sem turma em {offering.term}:{" "}
          {missing.map(({ code }) => code).join(", ")}. Essas disciplinas ficam
          fora de todas as grades.
        </p>
      )}
      {crowded.length > 0 && (
        <p className="rounded-card bg-mid-soft p-3 text-sm text-mid">
          Todas as turmas estão lotadas:{" "}
          {crowded.map(({ code }) => code).join(", ")}. Continuam na busca, mas
          pense em outra disciplina para o lugar.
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
                        (other) => other === campus || campuses.includes(other),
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
          {plural(hiddenFavourites, "favorita não está", "favoritas não estão")}{" "}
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
                            w.code === course ? { ...w, required: false } : w,
                          ),
                        })
                      }
                      className="min-h-11 rounded-control border border-line-strong bg-surface px-3 text-sm md:min-h-9"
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
          className="mt-3 rounded-card border border-bad bg-bad-soft p-4 text-bad"
          role="alert"
        >
          A busca falhou. Tire uma disciplina e tente de novo.
        </p>
      )}
    </>
  );
}

function Panels() {
  const {
    offering,
    catalog,
    completed,
    reviews,
    passRates,
    reviewsPublished,
    choices,
    choose,
    record,
    saveRecord,
    panel,
    go,
    title,
    names,
    looks,
    request,
    plan,
    searching,
    failed,
    schedules,
    open,
    rank,
    liked,
    comparing,
    setComparing,
    compared,
    stranded,
    chooseCampuses,
    replaces,
    suggestions,
    chooseWanted,
    degree,
    locked,
  } = useWorkspace();
  const { wanted, avoid, tiers, shift, pinned, favourites, campuses } = choices;
  const { professors } = choices;
  const Own = OWN_PANELS[panel];
  const titles: Partial<Record<Panel, string>> = {
    courses: `O que você quer pegar em ${offering.term}?`,
    schedules: "Melhores grades",
    week: "Sua semana",
    compare:
      compared.length > 1
        ? `Comparar ${compared.length} grades`
        : "Comparar grades",
    priorities: "Suas prioridades",
    history: "Seu histórico",
  };
  const needsCourses =
    (!request || failed) &&
    (panel === "week" || panel === "schedules" || panel === "compare");

  return (
    <Window equivalents={suggestions.items.length > 0}>
      <div className="mx-auto max-w-[1000px] space-y-4">
        <OfflineNotice collectedAt={offering.collectedAt} />
        {STEPPED.includes(panel) && <Stepper />}
        {Own && panel === "guide" && <Notices />}
        {Own && <Own />}
        <div hidden={!!Own}>
          {open && panel === "week" && (
            <p className="mb-1 text-xs font-extrabold tracking-widest text-accent uppercase">
              {rank > 0
                ? `Grade #${String(rank).padStart(2, "0")}`
                : "Sua escolha"}{" "}
              · {Math.round(open.score)} pontos
            </p>
          )}
          <div className="flex items-center justify-between gap-2">
            <h2
              id={Own ? undefined : "panel-title"}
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
                : panel === "courses"
                  ? "Busque por nome ou toque em “Quero pegar” no que falta no seu curso."
                  : "Escolha ao menos uma disciplina para ver as grades.")}
            {request && searching && "Procurando as melhores grades…"}
            {request && !searching && plan && summary(plan, schedules.length)}
            {request?.preferred?.length || request?.avoided?.length
              ? " Quem você quer vem primeiro, quem você evita fica por último, e a nota não muda."
              : ""}
          </p>
          {!Own && <Notices />}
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
            onChange={(next) => {
              chooseWanted(next);
              choose({ panel: "courses" });
            }}
            onCampuses={chooseCampuses}
            onCampus={() => go("campus")}
            offers={suggestions.byCourse}
            catalog={catalog}
            completed={completed}
            onHistory={() => go("history")}
            onOffers={() => go("equivalents")}
          />

          {panel === "courses" && (
            <div className="mt-6">
              <StillToTake />
            </div>
          )}
          {panel === "courses" && wanted.length > 0 && (
            <div className="action-bar sticky bottom-0 z-5 md:-bottom-9 mt-4 flex items-center gap-3 border-t border-line bg-surface py-3">
              <b className="mr-auto text-sm">
                {plural(wanted.length, "disciplina", "disciplinas")}
              </b>
              <button
                type="button"
                className="primary"
                onClick={() =>
                  go(hasChoice(request?.candidates) ? "professors" : "guide")
                }
              >
                Achar minha grade →
              </button>
            </div>
          )}
        </div>
        <div
          hidden={panel !== "history"}
          className="rounded-card border border-line bg-surface p-4"
        >
          <TranscriptPanel
            term={offering.term}
            onCampus={() => go("campus")}
            onDegree={() => go("degree")}
            onSearch={() => go("courses")}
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
          <button
            type="button"
            className="primary"
            onClick={() => go(wanted.length ? "guide" : "start")}
          >
            Refazer o caminho
          </button>
          <div data-tour="priorities">
            <Priorities
              tiers={tiers}
              shift={shift}
              context={
                request?.context ?? {
                  ...NO_CONTEXT,
                  avoid,
                  shift,
                  locked: locked.map(({ ways }) => ways),
                }
              }
              degreeRead={degree !== undefined}
              onTiers={(next) => choose({ tiers: next })}
              onShift={(next) => choose({ shift: next })}
            />
          </div>
          <ProfessorsLink />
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
            <div data-tour="schedules">
              <ScheduleList
                schedules={schedules}
                names={names}
                looks={looks}
                replaces={replaces}
                selected={scheduleKey(open)}
                liked={liked}
                comparing={compared.map(scheduleKey)}
                reviews={reviewsPublished ? reviews : undefined}
                professors={professors}
                onSelect={(key) => go("week", key)}
                onCompare={(key) => setComparing(toggled(comparing, key))}
              />
            </div>
          </div>
        )}
        {open &&
          panel === "compare" &&
          (compared.length > 1 ? (
            <Compare
              schedules={compared}
              ranked={schedules}
              names={names}
              looks={looks}
              reviews={reviewsPublished ? reviews : undefined}
              professors={professors}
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
            <AvoidedNotice names={avoidedIn(open.picks, professors)} />
            <div className="rounded-card border border-line p-2 md:p-4">
              <Week
                picks={open.picks}
                names={names}
                looks={looks}
                avoid={avoid}
                onAvoid={(next) => choose({ avoid: next })}
                record={
                  <ScoreRecord
                    picks={open.picks}
                    parts={open.parts}
                    score={open.score}
                  />
                }
              />
            </div>
            <ExportButtons
              disabled={searching}
              picks={open.picks}
              names={names}
              term={offering.term}
            />
            <LinkNotice professors={professors} />
            <div
              data-tour="details"
              className="rounded-card border border-line bg-surface p-4"
            >
              <SectionDetails
                picks={open.picks}
                names={names}
                reviews={reviews}
                passRates={passRates}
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
      </div>
    </Window>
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
