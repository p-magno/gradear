"use client";

import {
  type ReactNode,
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  KNOWN_CAMPUSES,
  inCampuses,
  travelMinutes,
} from "../../adapters/unb/campus";
import type { OfferedCourse, Offering } from "../../adapters/unb/offering";
import type { Reviews } from "../../adapters/unb/reviews";
import { type Context, NO_CONTEXT } from "../../criteria/criteria";
import type { Candidate } from "../../engine/generate";
import { chosenSchedule } from "../../planner/chosen";
import { type PlanRequest, scheduleOf } from "../../planner/plan";
import { withSections } from "../../planner/same-times";
import { relevantWeights, weightsFromTiers } from "../../scoring/weights";
import type { Choices, Panel } from "./choices";
import { shortNames } from "../../text/short-name";
import { scheduleKey } from "./schedule-list";
import { useChoices } from "./use-choices";
import { usePlan } from "./use-plan";
import { useRecord } from "./use-transcript";

/** How many Schedules the search keeps, the best ones. */
export const KEPT = 20;
const MAX_CREDITS = 32;
const COLORS = 7;

export interface Term {
  readonly offering: Offering;
  readonly reviews: Reviews;
  readonly reviewsPublished: boolean;
  /** True with the invented sample of data/sample. */
  readonly sample: boolean;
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

/**
 * Everything the panels share: the data of the term, what the student decided and what the
 * search found. Each panel reads it with `useWorkspace` and changes it with `choose`.
 */
function useWorkspaceState(
  { offering, reviews, reviewsPublished, sample }: Term,
  spawn?: () => Worker,
) {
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
  /** An address from before the guided path has no panel: with a schedule, it opens the week. */
  let opening: Panel = "start";
  if (selected) opening = "week";
  else if (wanted.length > 0) opening = "guide";
  const panel = choices.panel ?? opening;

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

  /** A short name and a colour for each course the student wants, the same on every screen. */
  const looks = useMemo(() => {
    const codes = wanted.map(({ code }) => code);
    const short = shortNames(codes.map((code) => names.get(code) ?? code));
    return new Map(
      codes.map((code, i) => [
        code,
        { short: short[i], color: (i % COLORS) + 1 },
      ]),
    );
  }, [wanted, names]);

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
  /** The one the student chose, even when it is not among the best; else the best one. */
  const open = useMemo(
    () =>
      schedules.find((s) => scheduleKey(s) === selected) ??
      (selected && request
        ? chosenSchedule(selected, request, travelMinutes)
        : null) ??
      schedules.at(0),
    [schedules, selected, request],
  );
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

  /** Set by `go`, so that only a move made here takes the focus and the scroll. */
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    // After the new panel is on screen, and after a menu dialog gave its focus back.
    title.current?.focus({ preventScroll: true });
    for (const area of [
      document.documentElement,
      document.querySelector(".content"),
    ]) {
      if (area) area.scrollTop = 0;
    }
  }, [panel]);

  function go(next: Panel, key = selected) {
    moved.current = next !== panel;
    choose({ panel: next, selected: key });
  }

  /** Zero when it is not among the ones kept. */
  const rank = open ? schedules.indexOf(open) + 1 : 0;
  return {
    /** How to start a search; the tests give one on the same thread. */
    spawn,
    offering,
    reviews,
    reviewsPublished,
    sample,
    choices,
    choose,
    record,
    saveRecord,
    /** The panel on screen, and the way to another one. */
    panel,
    go,
    /** The title of the panel gets the focus when the panel changes. */
    title,
    names,
    looks,
    request,
    plan,
    searching,
    failed,
    /** The Schedules kept, the best first, with the Sections the student chose. */
    schedules,
    open,
    rank,
    liked,
    hiddenFavourites,
    comparing,
    setComparing,
    compared,
    missing,
    stranded,
    elsewhere,
    chooseCampuses,
  };
}

export type Workspace = ReturnType<typeof useWorkspaceState>;

const WorkspaceContext = createContext<Workspace | null>(null);

export function WorkspaceProvider({
  term,
  spawn,
  children,
}: {
  term: Term;
  spawn?: () => Worker;
  children: ReactNode;
}) {
  return (
    <WorkspaceContext value={useWorkspaceState(term, spawn)}>
      {children}
    </WorkspaceContext>
  );
}

export function useWorkspace(): Workspace {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw new Error("useWorkspace outside WorkspaceProvider");
  return workspace;
}
