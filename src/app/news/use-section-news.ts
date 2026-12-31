import {
  type ReactNode,
  createContext,
  createElement,
  useCallback,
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
  markShown,
  remember,
  sectionNews,
  unreadIn,
} from "../../news/section-news";
import { useKept } from "../kept/use-kept";
import { takenOf } from "../planner/use-transcript";
import { useWorkspace } from "../planner/workspace";
import { useTourOn } from "../tour/state";
import { loadSeen, saveSeen, saveShown } from "./seen";

const NO_NEWS: SectionNews = { changed: [], opened: [] };

interface NewsOfVisit {
  readonly news: SectionNews;
  /** Only new Sections to tell, and at least one that no visit before this one showed. */
  readonly celebrates: boolean;
  /** The card is on the screen with these news. */
  readonly show: () => void;
  readonly read: () => void;
}

/**
 * What changed in the Sections the student follows since the last list seen on this device, and
 * how to say it was read. The list seen moves on by itself, except for what is still unread.
 */
export function useSectionNews(): NewsOfVisit {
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
  const celebrates =
    news.changed.length === 0 && markShown(seen, news.opened) !== seen;
  /** The device is told at once; this visit goes on celebrating what it began to celebrate. */
  const show = useCallback(() => {
    saveShown(news.opened, term);
    // Beside what broke a schedule the first time goes by without a celebration.
    if (news.changed.length > 0) setSeen((was) => markShown(was, news.opened));
  }, [news, term]);
  /** With nothing unread, the effect above writes the whole list down. */
  const read = () =>
    setSeen(remember(loadSeen(term), followedCodes(following), list));
  return { news, celebrates, show, read };
}

export interface SectionNewsState extends NewsOfVisit {
  readonly away: boolean;
  readonly setAway: (away: boolean) => void;
}

const SectionNewsContext = createContext<SectionNewsState | null>(null);

/** Shares a single `useSectionNews` state between `SectionNotice` and `LostSavedNotice`. */
export function SectionNewsProvider({ children }: { children: ReactNode }) {
  const visit = useSectionNews();
  const [away, setAway] = useState(false);
  return createElement(
    SectionNewsContext,
    { value: { ...visit, away, setAway } },
    children,
  );
}

/** Reads the shared `SectionNotice` state, or null when mounted outside `SectionNewsProvider`. */
export function useSharedSectionNews(): SectionNewsState | null {
  return useContext(SectionNewsContext);
}
