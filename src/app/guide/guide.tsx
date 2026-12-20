"use client";

import { useEffect, useMemo, useRef } from "react";
import { CRITERIA } from "../../criteria/criteria";
import { applyAnswers, changedCriteria, maskOf } from "../../guide/answers";
import { type ConditionId, countWith } from "../../guide/conditions";
import { nextQuestion } from "../../guide/next-question";
import { type Step, restrict } from "../../guide/path";
import { listOf } from "../../text/format";
import { shortNames } from "../../text/short-name";
import { usePlan } from "../planner/use-plan";
import { useWorkspace } from "../planner/workspace";
import { DeckView } from "./deck";
import { Funnel } from "./funnel";
import { Intro } from "./intro";
import { Question } from "./question";
import { type Mode, NO_DECK, useSession } from "./session";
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
          ["time", "Por horário"],
          ["deck", "Baralho"],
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
  const { request, choices, choose, go, names, offering, title } =
    useWorkspace();
  const [session, update] = useSession();
  const { screen, mode, want, avoid, trail, deck } = session;
  const third = screen === "third";
  const mask = maskOf([...want, ...avoid]);

  const baseRequest = useMemo(
    () =>
      request && { ...request, keep: KEPT, guide: { must: third ? mask : 0 } },
    [request, third, mask],
  );
  const base = usePlan(baseRequest);
  const narrowRequest = useMemo(
    () =>
      request && third && trail.length > 0
        ? {
            ...request,
            candidates: restrict(request.candidates, trail),
            keep: KEPT,
            guide: { must: mask },
          }
        : null,
    [request, third, trail, mask],
  );
  const narrow = usePlan(narrowRequest);
  const active = trail.length > 0 ? narrow : base;

  const first = useRef(true);
  useEffect(() => {
    if (first.current) first.current = false;
    else {
      title.current?.focus({ preventScroll: true });
      document.documentElement.scrollTop = 0;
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
  const colorOf = (course: string) =>
    `var(--cat-${(Math.max(0, codes.indexOf(course)) % 7) + 1})`;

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
  const all = tally ? countWith(tally, 0) : null;
  const baseTiers = session.base ?? choices.tiers;
  const answered = applyAnswers(baseTiers, want, avoid);
  const moved = changedCriteria(baseTiers, answered);
  const pool = base.plan?.schedules ?? [];
  const left =
    mode === "deck"
      ? Math.max(0, pool.length - deck.index)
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
      [kind]: list.includes(id) ? list.filter((x) => x !== id) : [...list, id],
    });
  }
  function finish(key: string) {
    choose({ tiers: answered });
    go("ready", key);
  }
  const candidates = trail.length
    ? restrict(request.candidates, trail)
    : request.candidates;
  const switcher = (
    <Switcher mode={mode} onMode={(next) => update({ mode: next })} />
  );
  const guideCounts = active.plan?.guide;
  const question =
    third && guideCounts && !active.searching
      ? nextQuestion(candidates, guideCounts)
      : null;
  const key = (picks: readonly { course: string; id: string }[]) =>
    picks.map(({ course, id }) => `${course}-${id}`).join("+");

  return (
    <div className="space-y-4">
      <Funnel
        counts={counts}
        stage={STAGE[screen]}
        total={all ?? 1}
        deck={mode === "deck" && third}
        complete={complete}
      />
      {moved.length > 0 && (screen === "avoid" || third) && (
        <p
          role="status"
          className={`rounded-card bg-accent-soft p-3 text-sm ${third ? "max-md:hidden" : ""}`}
        >
          A nota agora dá mais importância a{" "}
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
      {screen === "start" && (
        <Intro
          term={offering.term}
          total={all}
          complete={complete}
          best={pool[0] ?? null}
          courses={request.candidates.length}
          colorOf={colorOf}
          onStart={() =>
            update({
              screen: "want",
              want: [],
              avoid: [],
              trail: [],
              deck: NO_DECK,
              base: baseTiers,
            })
          }
          onList={() => go("schedules")}
          onImport={() => go("courses")}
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
          onBack={() =>
            update({ screen: screen === "want" ? "start" : "want" })
          }
          onNext={() => {
            choose({ tiers: answered });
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
          canUndo={trail.length > 0}
          switcher={switcher}
          onChoose={(step: Step) => update({ trail: [...trail, step] })}
          onUndo={() => update({ trail: trail.slice(0, -1) })}
          onBack={() => update({ screen: "avoid" })}
          onFinish={finish}
          onList={() => go("schedules")}
        />
      )}
      {third && mode === "deck" && (
        <DeckView
          pool={pool}
          found={base.plan?.guide?.left ?? pool.length}
          state={deck}
          short={short}
          colorOf={colorOf}
          switcher={switcher}
          onKeep={() => {
            const card = pool[deck.index];
            if (!card) return;
            update({
              deck: {
                index: deck.index + 1,
                saved: [...deck.saved, key(card.picks)],
                history: [...deck.history, "keep"],
              },
            });
          }}
          onPass={() => {
            if (!pool[deck.index]) return;
            update({
              deck: {
                ...deck,
                index: deck.index + 1,
                history: [...deck.history, "pass"],
              },
            });
          }}
          onUndo={() => {
            const last = deck.history.at(-1);
            if (!last) return;
            update({
              deck: {
                index: deck.index - 1,
                saved: last === "keep" ? deck.saved.slice(0, -1) : deck.saved,
                history: deck.history.slice(0, -1),
              },
            });
          }}
          onRestart={() => update({ deck: NO_DECK })}
          onBack={() => update({ screen: "avoid" })}
          onFinish={finish}
          onList={() => go("schedules")}
        />
      )}
    </div>
  );
}
