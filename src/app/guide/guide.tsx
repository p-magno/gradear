"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { CRITERIA } from "../../criteria/criteria";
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
import { avoidedIn } from "../../planner/professors";
import { ProfessorsLink } from "../professors/professors-link";
import { play } from "../sound/play";
import { WeekNotes, countTold } from "../ratings/week-notes";
import { toTop } from "../planner/to-top";
import { usePlan } from "../planner/use-plan";
import { WayOut } from "../planner/way-out";
import { useWorkspace } from "../planner/workspace";
import { DeckView } from "./deck";
import { Funnel } from "./funnel";
import { Intro } from "./intro";
import { Question } from "./question";
import { type Mode, NO_DECK, offerOf, useSession } from "./session";
import { ByTime } from "./third";
import { StepTitle, primary } from "./ui";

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
    blocked,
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

  /** An answer, not an undo nor a return, may end the path by itself. */
  const [justAnswered, setJustAnswered] = useState(false);
  /** The student moved a weight in the deck: the old cards stay until the new order comes. */
  const [reweighed, setReweighed] = useState(false);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else {
      title.current?.focus({ preventScroll: true });
      toTop();
    }
  }, [screen, title]);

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
  const baseTiers = baseOf(session.base, choices.tiers, want, avoid);
  const answered = applyAnswers(baseTiers, want, avoid);
  const moved = changedCriteria(baseTiers, answered);
  /** What the search found for the answers so far; nothing while it runs again. */
  const dealing =
    mode === "deck" && reweighed && (active.searching || base.searching);
  const pool =
    active.searching && !dealing ? [] : (active.plan?.schedules ?? []);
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
        setReweighed(false);
        update({ mode: next });
      }}
    />
  );
  const preference = <ProfessorsLink />;
  const guideCounts = active.plan?.guide;
  const question =
    third && guideCounts && !active.searching
      ? nextQuestion(candidates, guideCounts)
      : null;

  return (
    <div className="space-y-4">
      {wayOut ? (
        screen !== "start" && wayOut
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
      {base.failed && (
        <p
          role="alert"
          className="rounded-card border border-bad bg-bad-soft p-4 text-bad"
        >
          A busca falhou. Tire uma disciplina e tente de novo.
        </p>
      )}
      {third && mode === "time" && preference}
      {screen === "start" && (
        <Intro
          term={offering.term}
          total={all}
          complete={complete}
          wayOut={wayOut}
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
      {(screen === "want" || screen === "avoid") && (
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
          schedules={active.plan?.schedules ?? []}
          short={short}
          busy={active.searching || base.searching}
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
          busy={(active.searching || base.searching) && !dealing}
          dealing={dealing}
          complete={active.plan?.complete ?? true}
          tiers={choices.tiers}
          context={request.context}
          onTiers={(tiers) => {
            setReweighed(true);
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
            setReweighed(false);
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
