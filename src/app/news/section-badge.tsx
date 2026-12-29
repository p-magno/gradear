"use client";

import { SECTIONS_PAGE } from "../../adapters/unb/sigaa";
import {
  type BaselineChanges,
  type LostSavedSection,
  type SectionBadge,
  courseHasChange,
  lostSavedIn,
  sectionBadgeFor,
  shortBrazilianDay,
} from "../../news/baseline-changes";
import { brazilianDay } from "../../pwa/offline";
import { useKept } from "../kept/use-kept";
import { useWorkspace } from "../planner/workspace";
import { useTourOn } from "../tour/state";
import { useSharedSectionNews } from "./use-section-news";

function badgeLabel(badge: SectionBadge): string {
  const day = shortBrazilianDay(badge.since);
  const after = day ? ` depois de ${day}` : "";
  if (badge.kind === "placed") {
    return `já existia e agora entra nas grades${after}`;
  }
  if (badge.kind === "moved") return `horário mudou${after}`;
  return `abriu${after}`;
}

/** Discreet pill marking a section that opened or moved since the December reference list. */
export function SectionChangeBadge({
  changes,
  course,
  id,
  compact = false,
}: {
  changes?: BaselineChanges;
  course: string;
  id: string;
  compact?: boolean;
}) {
  const tour = useTourOn();
  if (tour || !changes) return null;
  const badge = sectionBadgeFor(changes, course, id);
  if (!badge) return null;
  const tone =
    badge.kind === "moved"
      ? "bg-mid-soft text-mid"
      : "bg-accent-soft text-accent";
  return (
    <span className="inline-flex flex-wrap items-baseline gap-1.5">
      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
        {badgeLabel(badge)}
      </span>
      {!compact && badge.kind === "moved" && (
        <span className="text-xs text-ink-muted">era {badge.was}</span>
      )}
    </span>
  );
}

/** Discreet course-level pill for course lists when any visible section opened or moved. */
export function CourseChangeBadge({
  changes,
  course,
  sectionIds,
}: {
  changes?: BaselineChanges;
  course: string;
  sectionIds?: readonly string[];
}) {
  const tour = useTourOn();
  if (tour || !changes) return null;
  const change = courseHasChange(changes, course, sectionIds);
  if (!change) return null;
  const day = shortBrazilianDay(change.since);
  const after = day ? ` depois de ${day}` : "";
  const tone =
    change.kind === "moved"
      ? "bg-mid-soft text-mid"
      : "bg-accent-soft text-accent";
  const label =
    change.kind === "moved"
      ? `horário mudou${after}`
      : change.kind === "placed"
        ? `turma já existia e agora entra nas grades${after}`
        : `abriu turma${after}`;
  return (
    <span
      className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}
    >
      {label}
    </span>
  );
}

/** One-line footnote giving the date of the current list and stating it is not in real time. */
export function ChangesFootnote({
  shown,
  at,
}: {
  shown: boolean;
  at?: string;
}) {
  const tour = useTourOn();
  if (tour || !shown) return null;
  const day = brazilianDay(at ?? "");
  return (
    <p className="mt-2 text-xs text-ink-muted">
      {day && `Lista do SIGAA lida em ${day} ou depois. `}Não é em tempo real:{" "}
      <a
        href={SECTIONS_PAGE}
        rel="noopener noreferrer"
        className="font-semibold underline"
      >
        confira no SIGAA
      </a>
      .
    </p>
  );
}

function describeLost(item: LostSavedSection, name: string): string {
  const day = shortBrazilianDay(item.since);
  const after = day ? ` depois de ${day}` : "";
  if (item.now.kind === "renamed") {
    return `${name}, turma ${item.id} parece ter mudado para o código ${item.now.code}${after}, no mesmo horário.`;
  }
  if (item.now.kind === "unplaced") {
    return `${name}, turma ${item.id} (era ${item.was}) continua na lista${after}, mas sem o horário ou a carga horária, e não entra nas grades.`;
  }
  return `${name}, turma ${item.id} (era ${item.was}) saiu da lista${after}.`;
}

/**
 * Discreet inline notice for a section from a shared link, saved schedule or pin that left the
 * list since the December reference. Works on a clean browser without a second top card.
 */
export function LostSavedNotice() {
  const { changes, choices, offering, names } = useWorkspace();
  const { keys: kept } = useKept(offering.term);
  const sharedNews = useSharedSectionNews();
  const tour = useTourOn();
  if (tour || !changes || Object.keys(changes.courses).length === 0) {
    return null;
  }
  const savedKeys = [
    ...[choices.selected ?? [], choices.favourites ?? [], kept]
      .flat()
      .flatMap((key) => key.split("+")),
    ...Object.entries(choices.pinned ?? {}).map((pin) => pin.join("-")),
  ];
  const covered = new Set(
    sharedNews && !sharedNews.away
      ? sharedNews.news.changed.map(({ course, id }) => `${course}-${id}`)
      : [],
  );
  const lost = lostSavedIn(changes, savedKeys).filter(
    ({ course, id }) => !covered.has(`${course}-${id}`),
  );
  if (lost.length === 0) return null;
  const day = brazilianDay(offering.collectedAt);
  return (
    <div
      role="status"
      className="mt-3 space-y-1 rounded-card bg-mid-soft p-3 text-sm text-mid"
    >
      {lost.map((item) => (
        <p key={`${item.course}-${item.id}`}>
          {describeLost(item, names.get(item.course) ?? item.course)}
        </p>
      ))}
      <p className="text-xs">
        {day && `Lista do SIGAA lida em ${day} ou depois. `}Não é em tempo real:{" "}
        <a
          href={SECTIONS_PAGE}
          rel="noopener noreferrer"
          className="font-semibold underline"
        >
          confira no SIGAA
        </a>
        .
      </p>
    </div>
  );
}
