"use client";

import { useRef, useState } from "react";
import { plural } from "../../text/format";
import { ChalkArrow } from "../chalk/arrow";
import { markUsed } from "../chalk/hints";
import { HEAR_THE_SCHEDULE } from "../chalk/phrases";
import { KeptWeeks } from "../kept/kept-weeks";
import { useKept } from "../kept/use-kept";
import { WeekNotes } from "../ratings/week-notes";
import { ExportButtons } from "../planner/export-buttons";
import { PANEL_LABELS } from "../planner/navigation";
import { scheduleKey } from "../planner/schedule-list";
import { useWorkspace } from "../planner/workspace";
import { Week } from "../planner/week";
import { avoidedIn } from "../../planner/professors";
import { AvoidedNotice } from "../professors/avoided-notice";
import { LinkNotice } from "../professors/link-notice";
import { NamedNotice } from "../professors/named-notice";
import { LostSavedNotice } from "../news/section-badge";
import { Backups } from "./backups";
import { Codes } from "./codes";
import { Granted } from "./granted";
import { Record } from "./record";

type View = "week" | "record";
const VIEWS: readonly (readonly [View, string])[] = [
  ["week", "Semana"],
  ["record", "Disco"],
];

/** What the first arrow points to, once the student used it (ADR 0068). */
const DISC_HINT = "disc";

/** The chosen schedule, ready for SIGAA (#106), as a week or as a record (#105). */
export function Ready() {
  const {
    open,
    rank,
    go,
    choose,
    title,
    justChosen,
    names,
    looks,
    request,
    offering,
    changes,
    choices,
    keepGranted,
    scheduleFor,
    reviews,
    passRates,
    reviewsPublished,
  } = useWorkspace();
  const { professors } = choices;
  const { keys, drop } = useKept(offering.term);
  const [showKept, setShowKept] = useState(false);
  const [view, setView] = useState<View>("week");
  const recordTab = useRef<HTMLButtonElement>(null);
  const kept = keys.flatMap((key) => scheduleFor(key) ?? []);
  // Taking out the last one leaves the dialog open, to say that there is none.
  const keptWeeks = (keys.length > 0 || showKept) && (
    <>
      <button
        type="button"
        onClick={() => setShowKept(true)}
        className="min-h-11 rounded-control border border-line-strong px-4 text-sm font-semibold hover:bg-tint md:min-h-9"
      >
        {plural(kept.length, "guardada", "guardadas")}
      </button>
      {showKept && (
        <KeptWeeks
          weeks={kept}
          hidden={keys.length - kept.length}
          names={names}
          looks={looks}
          reviews={reviewsPublished ? reviews : undefined}
          professors={professors}
          onDrop={drop}
          onPick={(selected) => {
            choose({ selected });
            setShowKept(false);
          }}
          onClose={() => setShowKept(false)}
        />
      )}
    </>
  );
  const heading = (
    <h2
      id="panel-title"
      ref={title}
      tabIndex={-1}
      className={`text-[21px] leading-tight font-bold tracking-tight lg:text-2xl ${justChosen ? "motion-safe:animate-[arrive_200ms_ease-out]" : ""}`}
    >
      {justChosen ? (
        <>
          <span aria-hidden>ACHOOU!</span>
          <span className="sr-only">Achou!</span>
        </>
      ) : (
        PANEL_LABELS.ready
      )}
    </h2>
  );
  if (!open) {
    return (
      <div className="space-y-4">
        {heading}
        <LostSavedNotice />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/icons/icon-192.png" alt="" className="mx-auto h-32" />
        <p className="text-center">Ainda não há uma grade aberta.</p>
        <div className="flex justify-center">{keptWeeks}</div>
        <button
          type="button"
          className="primary mx-auto block"
          onClick={() => go("schedules")}
        >
          Ver as grades
        </button>
      </div>
    );
  }
  const { picks, score, parts } = open;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          {heading}
          <p className="text-sm text-ink-muted">
            {rank > 0 ? `Grade #${rank}` : "Sua escolha"} · nota{" "}
            {Math.round(score)}
          </p>
        </div>
        {keptWeeks}
        {/* On a phone, a line of its own still starts from the right: the phrase needs the room. */}
        <div className="max-md:ml-auto">
          <div className="flex gap-1 rounded-control bg-surface-2 p-1">
            {VIEWS.map(([id, label]) => (
              <button
                key={id}
                ref={id === "record" ? recordTab : undefined}
                type="button"
                aria-pressed={view === id}
                onClick={() => {
                  if (id === "record") markUsed(DISC_HINT);
                  setView(id);
                }}
                className={`min-h-11 rounded-control px-4 text-sm font-medium md:min-h-9 ${view === id ? "bg-accent text-on-accent" : "hover:bg-tint"}`}
              >
                {label}
              </button>
            ))}
          </div>
          {view === "week" && (
            <ChalkArrow
              phrase={HEAR_THE_SCHEDULE}
              target={recordTab}
              hint={DISC_HINT}
              direction="up"
            />
          )}
        </div>
      </div>
      <NamedNotice picks={picks} names={names} term={offering.term} />
      <AvoidedNotice names={avoidedIn(picks, professors)} />
      <LostSavedNotice />
      {view === "week" ? (
        <Week
          picks={picks}
          names={names}
          looks={looks}
          avoid={choices.avoid}
          onAvoid={(avoid) => choose({ avoid })}
        />
      ) : (
        <Record picks={picks} parts={parts} score={score} arrow />
      )}
      <WeekNotes
        picks={picks}
        names={names}
        colorOf={(course) => `var(--cat-${looks.get(course)?.color ?? 7})`}
        reviews={reviews}
        passRates={passRates}
        published={!!reviewsPublished}
      />
      <Codes
        picks={picks}
        names={names}
        term={offering.term}
        changes={changes}
        collectedAt={offering.collectedAt}
      />
      {request && (
        <Backups
          picks={picks}
          request={request}
          names={names}
          score={score}
          pinned={choices.pinned}
          onList={() => go("schedules")}
          onSwap={(next) =>
            choose({ selected: scheduleKey({ picks: next, score, parts }) })
          }
        />
      )}
      <Granted
        key={scheduleKey(open)}
        picks={picks}
        names={names}
        pinned={choices.pinned}
        onKeep={(granted) => keepGranted(picks, granted)}
      />
      <ExportButtons
        picks={picks}
        names={names}
        term={offering.term}
        disabled={false}
      />
      <LinkNotice professors={professors} />
      <button
        type="button"
        onClick={() => go("guide")}
        className="min-h-11 text-sm font-medium text-accent underline"
      >
        Voltar às perguntas
      </button>
    </div>
  );
}
