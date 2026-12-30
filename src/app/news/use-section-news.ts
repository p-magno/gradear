import {
  type ReactNode,
  createContext,
  createElement,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { isActivity } from "../../curriculum/activity";
import { pendingByLevel } from "../../curriculum/progress";
import {
  type Following,
  type SectionNews,
  classListOf,
  followedCodes,
  remember,
  sectionNews,
  unreadIn,
} from "../../news/section-news";
import { useKept } from "../kept/use-kept";
import { takenOf } from "../planner/use-transcript";
import { useWorkspace } from "../planner/workspace";
import { useTourOn } from "../tour/state";
import { loadSeen, saveSeen } from "./seen";

const NO_NEWS: SectionNews = { changed: [], opened: [] };

/**
 * What changed in the Sections the student follows since the last list seen on this device, and
 * how to say it was read. The list seen moves on by itself, except for what is still unread.
 */
export function useSectionNews(): { news: SectionNews; read: () => void } {
  const {
    offering,
    catalog,
    choices,
    record,
    completed,
    direct,
    degree,
    settled,
  } = useWorkspace();
  const { term } = offering;
  const { keys: kept } = useKept(term);
  // The courses of the tour are not the student's, and nothing else speaks over it.
  const tour = useTourOn();
  const quiet = tour || !settled;
  const [seen, setSeen] = useState(() => loadSeen(term));
  const { wanted, selected, favourites, pinned, alternatives, campuses } =
    choices;
  const list = useMemo(() => {
    const units = new Map(degree?.courses.map((c) => [c.code, c.unit]));
    return classListOf({ offering, catalog }, (code) => units.get(code));
  }, [offering, catalog, degree]);
  const pending = useMemo(() => {
    const left = degree
      ? pendingByLevel(degree, new Set(record.passed), takenOf(record))
      : [];
    return [
      ...left
        .flatMap(({ courses }) => courses)
        .filter(({ name }) => !isActivity(name))
        .map(({ code }) => code),
      ...record.pending,
    ];
  }, [degree, record]);
  const following = useMemo<Following>(
    () => ({
      offering,
      catalog,
      completed,
      direct,
      list,
      pending,
      campuses,
      accepted: alternatives,
      listed: wanted.map(({ code }) => code),
      saved: [
        ...[selected ?? [], favourites, kept]
          .flat()
          .flatMap((key) => key.split("+")),
        ...Object.entries(pinned).map((pin) => pin.join("-")),
      ],
    }),
    [
      offering,
      catalog,
      completed,
      direct,
      list,
      pending,
      campuses,
      alternatives,
      wanted,
      selected,
      favourites,
      kept,
      pinned,
    ],
  );
  const news = useMemo(
    () => (quiet ? NO_NEWS : sectionNews(seen, following)),
    [quiet, seen, following],
  );
  useEffect(() => {
    if (quiet) return;
    const codes = followedCodes(following);
    saveSeen(remember(loadSeen(term), codes, list, unreadIn(news)), term);
  }, [quiet, following, list, news, term]);
  /** With nothing unread, the effect above writes the whole list down. */
  const read = () =>
    setSeen(remember(loadSeen(term), followedCodes(following), list));
  return { news, read };
}

type SectionNewsState = {
  readonly news: SectionNews;
  readonly read: () => void;
  readonly away: boolean;
  readonly setAway: (away: boolean) => void;
};

const SectionNewsContext = createContext<SectionNewsState | null>(null);

/** Shares a single `useSectionNews` state between `SectionNotice` and `LostSavedNotice`. */
export function SectionNewsProvider({ children }: { children: ReactNode }) {
  const { news, read } = useSectionNews();
  const [away, setAway] = useState(false);
  return createElement(
    SectionNewsContext,
    { value: { news, read, away, setAway } },
    children,
  );
}

/** Reads the shared `SectionNotice` state, or null when mounted outside `SectionNewsProvider`. */
export function useSharedSectionNews(): SectionNewsState | null {
  return useContext(SectionNewsContext);
}
