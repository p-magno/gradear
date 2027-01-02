"use client";

import { type ReactNode, useEffect, useMemo, useRef, useState } from "react";
import { CRITERIA } from "../../criteria/criteria";
import { blocksIn } from "../../engine/week-mask";
import {
  toggleAnswer,
  applyAnswers,
  baseOf,
  changedCriteria,
  maskOf,
} from "../../guide/answers";
import { type ConditionId, countWith } from "../../guide/conditions";
import { nextQuestion } from "../../guide/next-question";
import { type Step, requiredAfter, restrict } from "../../guide/path";
import { listOf } from "../../text/format";
import { shortNames } from "../../text/short-name";
import { KeptWeeks } from "../kept/kept-weeks";
import { useKept } from "../kept/use-kept";
import { hoursToFree } from "../../planner/blocked";
import { avoidedIn } from "../../planner/professors";
import { ProfessorsLink } from "../professors/professors-link";
import { play } from "../sound/play";
import { WeekNotes, countTold } from "../ratings/week-notes";
import { toTop } from "../planner/to-top";
import { usePlan } from "../planner/use-plan";
import { TOO_MANY_WEEKS, WayOut } from "../planner/way-out";
import { useWorkspace } from "../planner/workspace";
import { CannotLine } from "./cannot-line";
import { DeckView } from "./deck";
import { Funnel } from "./funnel";
import { Intro } from "./intro";
import { MarkingWeek } from "./marking-week";
import { NoneLeft } from "./none-left";
import { Question } from "./question";
import { type Deck, type Mode, NO_DECK, offerOf, useSession } from "./session";
import { ByTime } from "./third";
import { Icon, StepTitle, link, primary, quiet } from "./ui";

/** How many of the best Schedules the path keeps to show and to compare. */
const KEPT = 300;
const STAGE = { start: 0, want: 1, avoid: 2, third: 3 } as const;
const NO_COUNTS = { tally: [], left: 0, sections: {} };

function Switcher({
  mode,
  onMode,
}: {
  mode: Mode;
  onMode: (mode: Mode) => void;
}) {
  return (
    <div className="inline-flex rounded-card bg-tint p-[3px]">
      {(
        [
          ["deck", "Baralho"],
          ["time", "Por horário"],
        ] as const
      ).map(([id, label]) => (
        <button
          key={id}
          type="button"
          aria-pressed={mode === id}
          onClick={() => onMode(id)}
          className={`min-h-11 rounded-[9px] px-3 text-[13px] font-semibold md:min-h-9 ${
            mode === id ? "bg-surface text-accent shadow-sm" : "text-ink-muted"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** The guided path (#104, ADR 0032): three questions, a funnel that shows what is left. */
export function Guide() {
  const {
    request,
    unblocked,
    avoid: unwanted,
    blocked,
    removed,
    mark,
    choices,
    choose,
    go,
    pickSchedule,
    names,
    looks,
    scheduleFor,
    reviews,
    passRates,
    reviewsPublished,
    offering,
    title,
    spawn,
  } = useWorkspace();
  const { professors } = choices;
  const { keys: keptKeys, keep, drop } = useKept(offering.term);
  const [showKept, setShowKept] = useState(false);
  // Before the hours marked "Não posso": a mark is not a new offer, and keeps the answers.
  const offer = offerOf(offering, unblocked?.candidates);
  const [session, update, changed] = useSession(offer);
  const { screen, mode, want, avoid, trail, deck } = session;
  const third = screen === "third";
  const mask = maskOf([...want, ...avoid]);

  /** Questions 1 and 2 only read the tally, which the answers do not change. */
  const must = third ? mask : 0;
  const baseRequest = useMemo(
    () => request && { ...request, keep: KEPT, guide: { must } },
    [request, must],
  );
  const base = usePlan(baseRequest, spawn);
  const narrowRequest = useMemo(
    () =>
      request && third && trail.length > 0
        ? {
            ...request,
            candidates: restrict(request.candidates, trail),
            required: requiredAfter(
              request.required,
              trail,
              request.candidates,
            ),
            keep: KEPT,
            guide: { must: mask },
            // The hours to free are told for the whole list, and not for each answer.
            blocked: null,
          }
        : null,
    [request, third, trail, mask],
  );
  const narrow = usePlan(narrowRequest, spawn);
  const active = trail.length > 0 ? narrow : base;
  const searching = active.searching || base.searching;
  const failed = base.failed || active.failed;
  /** There are schedules, but none with the answers in the hours left by "Não posso" (ADR 0069). */
  const stuck =
    third &&
    removed > 0 &&
    !searching &&
    (base.plan?.found ?? 0) > 0 &&
    active.plan?.guide?.left === 0;
  /** The same search without the marks: what has the answers, and then which hours keep it out. */
  const stuckRequest = useMemo(
    () =>
      unblocked && stuck
        ? {
            ...unblocked,
            candidates: restrict(unblocked.candidates, trail),
            required: requiredAfter(
              unblocked.required,
              trail,
              unblocked.candidates,
            ),
            keep: KEPT,
            guide: { must: mask },
          }
        : null,
    [unblocked, stuck, trail, mask],
  );
  const without = usePlan(stuckRequest, spawn);

  /** An answer, not an undo nor a return, may end the path by itself. */
  const [justAnswered, setJustAnswered] = useState(false);
  /** The student moved a weight or marked an hour in the deck: the old cards stay until the new ones come. */
  const [redealt, setRedealt] = useState<"weights" | "hours" | null>(null);
  /** While the week to mark "Não posso" is open: what there was, in case nothing changes. */
  const deckInputs = () =>
    JSON.stringify([choices.wanted, choices.pinned, unwanted, blocked]);
  const [marking, setMarking] = useState<{
    readonly offer: string;
    readonly inputs: string;
    readonly deck: Deck;
  } | null>(null);
  const isMarking = marking !== null;
  const opener = useRef<HTMLButtonElement>(null);
  const first = useRef(true);
  const wasMarking = useRef(false);
  useEffect(() => {
    const closed = wasMarking.current && !isMarking;
    wasMarking.current = isMarking;
    if (first.current) first.current = false;
    else if (closed && opener.current) opener.current.focus();
    else {
      title.current?.focus({ preventScroll: true });
      toTop();
    }
  }, [screen, isMarking, title]);
  const wasFailed = useRef(failed);
  useEffect(() => {
    const started = failed && !wasFailed.current;
    wasFailed.current = failed;
    if (started && !isMarking && (screen === "want" || screen === "avoid")) {
      title.current?.focus({ preventScroll: true });
      toTop();
    }
  }, [failed, isMarking, screen, title]);

  const codes = useMemo(
    () => request?.candidates.map(({ code }) => code) ?? [],
    [request],
  );
  const short = useMemo(() => {
    const list = shortNames(codes.map((c) => names.get(c) ?? c));
    return new Map(codes.map((code, i) => [code, list[i]]));
  }, [codes, names]);
  /** An alternative has the colour of the first course it counts for. */
  const colorOf = (course: string) => {
    const counts = request?.candidates.find(({ code }) => code === course)
      ?.fulfils?.[0];
    const at = codes.indexOf(counts ?? course);
    return `var(--cat-${(Math.max(0, at < 0 ? codes.indexOf(course) : at) % 7) + 1})`;
  };

  if (!request) {
    return (
      <section className="space-y-3">
        <StepTitle>Escolha as disciplinas</StepTitle>
        <p className="text-ink-muted">
          O caminho precisa saber o que você quer cursar para contar as grades.
        </p>
        <button type="button" className={primary} onClick={() => go("courses")}>
          Escolher disciplinas
        </button>
      </section>
    );
  }

  const tally = base.plan?.guide?.tally ?? null;
  const complete = base.plan?.complete ?? true;
  /** No week at all: the path would lead nowhere, so the way out takes its place (ADR 0061). */
  const none = base.plan?.found === 0;
  const all = tally && !(none && base.searching) ? countWith(tally, 0) : null;
  const wayOut = none && !base.searching && base.plan && (
    <WayOut plan={base.plan} />
  );
  const failure = failed && (
    <p
      role="alert"
      className="rounded-card border border-bad bg-bad-soft p-4 text-bad"
    >
      A busca falhou. Tire uma disciplina e tente de novo.
    </p>
  );
  const baseTiers = baseOf(session.base, choices.tiers, want, avoid);
  const answered = applyAnswers(baseTiers, want, avoid);
  const moved = changedCriteria(baseTiers, answered);
  /** What the search found for the answers so far; nothing while it runs again. */
  const dealing = mode === "deck" && searching ? redealt : null;
  const pool =
    active.searching && !dealing ? [] : (active.plan?.schedules ?? []);
  const deckNotice =
    third &&
    mode === "deck" &&
    !searching &&
    pool.length === 0 &&
    (failure || (!complete && wayOut));
  const key = (picks: readonly { course: string; id: string }[]) =>
    picks.map(({ course, id }) => `${course}-${id}`).join("+");
  /** A new weight may take a kept week out of the best ones: it is put together again. */
  const kept = keptKeys.flatMap(
    (id) =>
      pool.find(({ picks }) => key(picks) === id) ?? scheduleFor(id) ?? [],
  );
  const left =
    mode === "deck"
      ? Math.max(0, pool.length - deck.index)
      : active.searching
        ? null
        : (active.plan?.guide?.left ?? null);
  const counts: (number | null)[] = [
    all,
    tally ? countWith(tally, maskOf(want)) : null,
    tally ? countWith(tally, mask) : null,
    third ? left : null,
    1,
  ];

  function toggle(kind: "want" | "avoid", id: ConditionId) {
    const list = kind === "want" ? want : avoid;
    update({
      [kind]: toggleAnswer(list, id),
    });
  }
  /** The weights are in place since question 3 began, and may have been changed by hand. */
  function finish(key: string) {
    pickSchedule("ready", key);
  }
  const candidates = trail.length
    ? restrict(request.candidates, trail)
    : request.candidates;
  /** The weights follow the screen: going back takes back what the answers gave. */
  function weigh(upTo: "none" | "want" | "all") {
    choose({
      tiers: applyAnswers(
        baseTiers,
        upTo === "none" ? [] : want,
        upTo === "all" ? avoid : [],
      ),
    });
  }
  const switcher = (
    <Switcher
      mode={mode}
      onMode={(next) => {
        setRedealt(null);
        update({ mode: next });
      }}
    />
  );
  const preference = <ProfessorsLink />;
  const marked = blocksIn(blocked) > 0;
  const cannot = (
    <CannotLine
      ref={opener}
      onOpen={() => setMarking({ offer, inputs: deckInputs(), deck })}
    >
      {third ? (
        <>
          Não pode em algum destes horários? <b>Marque</b>
        </>
      ) : (
        <>
          Trabalho, estágio ou outro compromisso?{" "}
          <b className="block">Marque quando você não pode</b>
        </>
      )}
    </CannotLine>
  );
  let noneLeft: ReactNode = null;
  if (stuck) {
    noneLeft = (
      <NoneLeft
        answered={trail.length > 0 ? "escolhas" : "respostas"}
        complete={active.plan?.complete ?? true}
        weeks={hoursToFree(
          (without.searching ? [] : (without.plan?.schedules ?? [])).map(
            ({ picks }) => picks,
          ),
          blocked,
          choices.pinned,
        )}
      />
    );
  } else if (
    !wayOut &&
    active.plan?.complete === false &&
    active.plan.guide?.left === 0
  ) {
    noneLeft = (
      <p role="status" className="text-sm text-ink-muted">
        {TOO_MANY_WEEKS}
      </p>
    );
  } else if (wayOut && complete && marked) {
    // What to do is right above: it is the same for the whole path.
    noneLeft = (
      <p className="text-sm text-ink-muted">
        Nenhuma grade cabe nos horários em que você pode. O que liberar está
        logo acima.
      </p>
    );
  }

  if (marking) {
    const counted = third ? active.plan : base.plan;
    return (
      <MarkingWeek
        avoid={unwanted}
        blocked={blocked}
        count={
          failure
            ? null
            : {
                found: searching
                  ? null
                  : ((third ? counted?.guide?.left : counted?.found) ?? null),
                complete: counted?.complete ?? true,
              }
        }
        help={failure || wayOut || (stuck && noneLeft)}
        onMark={(at, as) => {
          mark(at, as);
          if (!third) return;
          // Other cards, like after a new weight: the answers and the kept weeks stay.
          setRedealt("hours");
          update({ deck: NO_DECK });
        }}
        onDone={() => {
          if (marking.offer === offer) {
            update({
              deck: marking.inputs === deckInputs() ? marking.deck : NO_DECK,
            });
          }
          setMarking(null);
        }}
      />
    );
  }
  const guideCounts = active.plan?.guide;
  const question =
    third && guideCounts && !active.searching
      ? nextQuestion(candidates, guideCounts)
      : null;

  return (
    <div className="space-y-4">
      {wayOut ? (
        screen !== "start" && !deckNotice && wayOut
      ) : (
        <Funnel
          counts={counts}
          stage={STAGE[screen]}
          total={all ?? 1}
          deck={mode === "deck" && third}
          complete={complete}
        />
      )}
      {changed && screen === "start" && (
        <p
          role="status"
          className="rounded-card bg-mid-soft p-3 text-sm text-mid"
        >
          A oferta mudou, recomeçamos daqui.
        </p>
      )}
      {moved.length > 0 &&
        (screen === "avoid" || (third && mode === "time")) && (
          <p
            role="status"
            className={`rounded-card bg-accent-soft p-3 text-sm ${third ? "max-md:hidden" : ""}`}
          >
            {third ? "A nota agora dá" : "Ao continuar, a nota passa a dar"}{" "}
            mais importância a{" "}
            {listOf(moved.map((id) => CRITERIA[id].label.toLowerCase()))}.
          </p>
        )}
      {!deckNotice && failure}
      {third && mode === "time" && preference}
      {screen === "start" && (
        <Intro
          term={offering.term}
          total={all}
          failed={failed}
          complete={complete}
          wayOut={wayOut}
          marked={marked}
          cannot={cannot}
          best={pool[0] ?? null}
          colorOf={colorOf}
          onStart={() => {
            weigh("none");
            update({
              screen: "want",
              want: [],
              avoid: [],
              trail: [],
              deck: NO_DECK,
              base: baseTiers,
            });
          }}
          onList={() => go("schedules")}
          onCourses={() => go("courses")}
        />
      )}
      {(screen === "want" || screen === "avoid") && failed && (
        <section aria-label={`Pergunta ${screen === "want" ? 1 : 2} de 3`}>
          <StepTitle>
            {screen === "want"
              ? "O que não pode faltar na sua semana?"
              : "O que estraga a sua semana?"}
          </StepTitle>
          <button
            type="button"
            className={link}
            onClick={() => go("schedules")}
          >
            <Icon name="list" />
            Ver a lista completa de grades
          </button>
          <div className="action-bar flex flex-wrap items-center gap-2">
            <button
              type="button"
              aria-label="Voltar"
              className={quiet}
              onClick={() => {
                weigh("none");
                update({ screen: screen === "want" ? "start" : "want" });
              }}
            >
              <Icon name="left" />
            </button>
            <button
              type="button"
              className={primary}
              onClick={() => go("courses")}
            >
              Escolher disciplinas
            </button>
          </div>
        </section>
      )}
      {(screen === "want" || screen === "avoid") && !failed && (
        <Question
          first={screen === "want"}
          want={want}
          avoid={avoid}
          tally={tally}
          complete={complete}
          onToggle={(id) => toggle(screen === "want" ? "want" : "avoid", id)}
          onBack={() => {
            weigh("none");
            update({ screen: screen === "want" ? "start" : "want" });
          }}
          onNext={() => {
            weigh(screen === "want" ? "want" : "all");
            update(
              screen === "want"
                ? { screen: "avoid", base: baseTiers }
                : {
                    screen: "third",
                    base: baseTiers,
                    trail: [],
                    deck: NO_DECK,
                  },
            );
          }}
          onList={() => go("schedules")}
        />
      )}
      {third && mode === "time" && (
        <ByTime
          question={question}
          candidates={candidates}
          counts={guideCounts ?? NO_COUNTS}
          failed={failed}
          none={
            (noneLeft || marked) && (
              <>
                {noneLeft}
                {marked && cannot}
              </>
            )
          }
          schedules={active.plan?.schedules ?? []}
          short={short}
          busy={searching}
          complete={active.plan?.complete ?? true}
          canUndo={trail.length > 0}
          switcher={switcher}
          onChoose={(step: Step) => {
            setJustAnswered(true);
            update({ trail: [...trail, step], deck: NO_DECK });
          }}
          onUndo={() => {
            setJustAnswered(false);
            update({ trail: trail.slice(0, -1), deck: NO_DECK });
          }}
          arrived={justAnswered}
          onBack={() => {
            weigh("want");
            update({ screen: "avoid" });
          }}
          onFinish={finish}
          onList={() => go("schedules")}
          colorOf={colorOf}
        />
      )}
      {third && mode === "deck" && (
        <DeckView
          pool={pool}
          found={active.plan?.guide?.left ?? pool.length}
          blocked={blocked}
          cannot={cannot}
          none={deckNotice || noneLeft}
          busy={searching && !dealing}
          dealing={dealing}
          complete={active.plan?.complete ?? true}
          tiers={choices.tiers}
          context={request.context}
          onTiers={(tiers) => {
            setRedealt("weights");
            choose({ tiers });
            update({ deck: NO_DECK });
          }}
          state={deck}
          kept={kept}
          short={short}
          colorOf={colorOf}
          switcher={switcher}
          opinions={(picks, changed) => (
            <WeekNotes
              picks={picks}
              names={short}
              colorOf={colorOf}
              changed={changed}
              reviews={reviews}
              passRates={passRates}
              published={reviewsPublished}
            />
          )}
          told={(picks) => (reviewsPublished ? countTold(picks, reviews) : 0)}
          avoided={(picks) => avoidedIn(picks, professors)}
          preference={preference}
          onKeep={() => {
            const card = pool[deck.index];
            if (!card) return;
            const id = key(card.picks);
            // Dealt again after a new weight, a week may already be among the kept ones.
            const again = keptKeys.includes(id);
            keep(id);
            play("keep");
            update({
              deck: {
                index: deck.index + 1,
                history: [...deck.history, again ? "pass" : "keep"],
              },
            });
          }}
          onPass={() => {
            if (!pool[deck.index]) return;
            play("pass");
            update({
              deck: {
                index: deck.index + 1,
                history: [...deck.history, "pass"],
              },
            });
          }}
          onUndo={() => {
            const last = deck.history.at(-1);
            if (!last) return;
            const card = pool[deck.index - 1];
            if (last === "keep" && card) drop(key(card.picks));
            update({
              deck: {
                index: deck.index - 1,
                history: deck.history.slice(0, -1),
              },
            });
          }}
          onShowKept={() => setShowKept(true)}
          onRestart={() => update({ deck: NO_DECK })}
          onBack={() => {
            setRedealt(null);
            weigh("want");
            update({ screen: "avoid" });
          }}
          onFinish={finish}
          onList={() => go("schedules")}
        />
      )}
      {showKept && (
        <KeptWeeks
          weeks={kept}
          hidden={keptKeys.length - kept.length}
          names={names}
          looks={looks}
          reviews={reviewsPublished ? reviews : undefined}
          professors={professors}
          blocked={blocked}
          onDrop={drop}
          onPick={(id) => {
            setShowKept(false);
            finish(id);
          }}
          onClose={() => setShowKept(false)}
        />
      )}
    </div>
  );
}
