import { useCallback, useEffect, useState } from "react";
import type { Offering } from "../../adapters/unb/offering";
import type { CriterionId } from "../../criteria/criteria";
import type { Candidate } from "../../engine/generate";
import { type ConditionId, CONDITION_IDS } from "../../guide/conditions";
import type { Step } from "../../guide/path";
import type { Tier } from "../../scoring/weights";

export type Screen = "start" | "want" | "avoid" | "third";
export type Mode = "time" | "deck";

export interface Deck {
  readonly index: number;
  readonly history: readonly ("keep" | "pass")[];
}

/** Where the student is on the path; it lives in this tab, so a reload does not lose it. */
export interface Session {
  /** The offer the path was walked on: another offer, another path. */
  readonly offer: string;
  readonly screen: Screen;
  readonly mode: Mode;
  readonly want: readonly ConditionId[];
  readonly avoid: readonly ConditionId[];
  /** The priorities from before the answers changed them. */
  readonly base: Readonly<Record<CriterionId, Tier>> | null;
  readonly trail: readonly Step[];
  readonly deck: Deck;
}

const KEY = "gradear.guide";
/** Told to a path that is already on screen, which has read the storage before. */
const OPENED = "gradear-guide";
export const NO_DECK: Deck = { index: 0, history: [] };
export const FRESH: Session = {
  offer: "",
  screen: "start",
  mode: "deck",
  want: [],
  avoid: [],
  base: null,
  trail: [],
  deck: NO_DECK,
};

const ids = (value: unknown, limit: number): ConditionId[] =>
  Array.isArray(value)
    ? value
        .filter((id): id is ConditionId => CONDITION_IDS.includes(id))
        .slice(0, limit)
    : [];

/** The tab's storage can be empty, blocked or edited: each piece is checked. */
export function readSession(
  raw: string | null,
  offer: string,
): { session: Session; changed: boolean } {
  const fresh = { session: { ...FRESH, offer }, changed: false };
  try {
    const data = JSON.parse(raw ?? "null");
    if (!data || typeof data !== "object") return fresh;
    if (data.offer !== offer) {
      return { session: fresh.session, changed: true };
    }
    const deck = data.deck ?? {};
    const strings = (v: unknown) =>
      Array.isArray(v)
        ? v.filter((s): s is string => typeof s === "string")
        : [];
    return {
      changed: false,
      session: {
        offer,
        screen: ["start", "want", "avoid", "third"].includes(data.screen)
          ? data.screen
          : "start",
        mode: data.mode === "time" ? "time" : "deck",
        want: ids(data.want, 2),
        avoid: ids(data.avoid, 2),
        base: data.base && typeof data.base === "object" ? data.base : null,
        trail: Array.isArray(data.trail)
          ? data.trail.flatMap((step: Step) =>
              typeof step?.course === "string"
                ? [{ course: step.course, ids: strings(step.ids) }]
                : [],
            )
          : [],
        deck: {
          index:
            Number.isInteger(deck.index) && deck.index >= 0 ? deck.index : 0,
          history: Array.isArray(deck.history)
            ? deck.history.filter((h: unknown) => h === "keep" || h === "pass")
            : [],
        },
      },
    };
  } catch {
    return fresh;
  }
}

/** Names the data the path is walked on: the Term, the day of the data and the courses. */
export function offerOf(
  { term, collectedAt }: Pick<Offering, "term" | "collectedAt">,
  candidates: readonly Pick<Candidate, "code" | "sections">[] = [],
): string {
  const courses = candidates.map((c) => `${c.code}:${c.sections.length}`);
  return `${term}|${collectedAt}|${courses.join(",")}`;
}

/** The next time the path opens, it opens on the deck (the tour shows it). */
export function openOnDeck(offer: string) {
  try {
    const session = { ...FRESH, offer, screen: "third" };
    sessionStorage.setItem(KEY, JSON.stringify(session));
    window.dispatchEvent(new Event(OPENED));
  } catch {
    // Blocked storage: the path opens on its first screen.
  }
}

/** Another order of the weeks: the deck starts again from the first card, the answers stay. */
export function dealAgain() {
  try {
    const session = JSON.parse(sessionStorage.getItem(KEY) ?? "null");
    if (!session) return;
    sessionStorage.setItem(KEY, JSON.stringify({ ...session, deck: NO_DECK }));
  } catch {
    // Blocked storage: the path starts again by itself.
  }
}

/** `offer` names the data the path is walked on; `changed` says the saved path was dropped. */
export function useSession(
  offer: string,
): [Session, (change: Partial<Session>) => void, boolean] {
  const [state, set] = useState(() => {
    try {
      return readSession(sessionStorage.getItem(KEY), offer);
    } catch {
      return readSession(null, offer);
    }
  });
  const [changed, setChanged] = useState(state.changed);
  const session =
    state.session.offer === offer ? state.session : { ...FRESH, offer };
  if (state.session.offer !== offer) {
    // The data changed while the page was open (another course, another campus).
    set({ session, changed: true });
    setChanged(true);
  }
  useEffect(() => {
    const again = () => set(readSession(sessionStorage.getItem(KEY), offer));
    window.addEventListener(OPENED, again);
    return () => window.removeEventListener(OPENED, again);
  }, [offer]);
  const update = useCallback((change: Partial<Session>) => {
    set((current) => {
      const next = {
        session: { ...current.session, ...change },
        changed: false,
      };
      try {
        sessionStorage.setItem(KEY, JSON.stringify(next.session));
      } catch {
        // Blocked storage: the path still works until the page reloads.
      }
      return next;
    });
    setChanged(false);
  }, []);
  return [session, update, changed];
}
