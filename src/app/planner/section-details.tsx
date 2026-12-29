import {
  type PassRates,
  describeCoursePassRate,
  readPassRates,
} from "../../adapters/unb/pass-rates";
import type { Reviews } from "../../adapters/unb/reviews";
import type { Section } from "../../engine/section";
import {
  describePeriod,
  describePlace,
  describeSeatsDay,
  describeTimes,
  listOf,
  personName,
} from "../../text/format";
import { CoursePercentages } from "../ratings/course-percentages";
import { OpinionSources, ProfessorReviews } from "../ratings/professor-reviews";
import { SeatsNotice } from "../result/seats-notice";
import { sectionBadgeFor } from "../../news/baseline-changes";
import { ChangesFootnote, SectionChangeBadge } from "../news/section-badge";
import { useWorkspace } from "./workspace";

const NO_PASS_RATES = readPassRates(null);

/** Each Section with its Professors and what students say of them, the comments first (ADR 0043). */
export function SectionDetails({
  picks,
  names,
  reviews,
  passRates = NO_PASS_RATES,
  reviewsPublished = true,
  pinned,
  onPin,
  twins = () => [],
  onSwap,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  reviews: Reviews;
  passRates?: PassRates;
  reviewsPublished?: boolean;
  pinned: Readonly<Record<string, string>>;
  onPin: (course: string, id: string) => void;
  /** The other Sections of the Course at the same times: the search shows only one of them. */
  twins?: (section: Section) => readonly Section[];
  onSwap?: (section: Section, twin: Section) => void;
}) {
  const { offering, changes } = useWorkspace();
  const hasAnyBadge =
    !!changes &&
    picks.some(
      (section) =>
        sectionBadgeFor(changes, section.course, section.id) !== null ||
        twins(section).some(
          (twin) => sectionBadgeFor(changes, twin.course, twin.id) !== null,
        ),
    );
  return (
    <div>
      <h3 className="font-semibold">Turmas e docentes</h3>
      {picks.some(({ seats }) => seats) && (
        <div className="mt-2">
          <SeatsNotice term={offering.term} />
        </div>
      )}
      <ul className="divide-y divide-line">
        {picks.map((section) => {
          const coursePassRate = reviewsPublished
            ? passRates.ofCourse(section.course)
            : undefined;
          return (
            <li key={section.course} className="py-3">
              <button
                type="button"
                aria-pressed={pinned[section.course] === section.id}
                aria-label={`Fixar ${names.get(section.course) ?? section.course} turma ${section.id}`}
                onClick={() => onPin(section.course, section.id)}
                className={`float-right ml-2 min-h-11 rounded-control border px-3 text-sm md:min-h-9 ${pinned[section.course] === section.id ? "border-accent bg-accent-soft font-medium" : "border-line-strong"}`}
              >
                {pinned[section.course] === section.id ? "✓ Fixada" : "Fixar"}
              </button>
              <p className="flex flex-wrap items-baseline gap-x-1.5 gap-y-1">
                <span className="font-medium">
                  {names.get(section.course) ?? section.course}
                </span>
                <span className="font-mono text-xs text-ink-muted">
                  {section.course} T{section.id}
                </span>
                <SectionChangeBadge
                  changes={changes}
                  course={section.course}
                  id={section.id}
                />
              </p>
              <p className="text-sm text-ink-muted">
                {describeTimes(section)} · {describePlace(section)}
                {section.seats &&
                  ` · ${Math.max(0, section.seats.offered - section.seats.taken)} de ${section.seats.offered} vagas livres${describeSeatsDay(section.seats.at)}`}
                {section.period && ` · ${describePeriod(section.period)}`}
              </p>
              {coursePassRate && (
                <p className="text-xs text-ink-muted tabular-nums">
                  {describeCoursePassRate(coursePassRate)}
                </p>
              )}
              {reviewsPublished && (
                <CoursePercentages
                  course={section.course}
                  passRates={passRates}
                />
              )}
              {section.professors.length === 0 && (
                <p className="text-sm text-ink-muted">Docente a definir</p>
              )}
              {section.professors.map((professor) => (
                <ProfessorReviews
                  key={professor}
                  course={section.course}
                  professor={professor}
                  reviews={reviews}
                  passRates={passRates}
                  published={reviewsPublished}
                />
              ))}
              {twins(section).length > 0 && (
                <div className="mt-2 text-sm">
                  <p className="text-ink-muted">No mesmo horário:</p>
                  <ul className="mt-1 flex flex-wrap gap-2">
                    {twins(section).map((twin) => (
                      <li key={twin.id}>
                        <button
                          type="button"
                          onClick={() => onSwap?.(section, twin)}
                          className="min-h-11 rounded-control border border-line-strong px-3 text-left md:min-h-9"
                        >
                          Trocar pela turma {twin.id}
                          {twin.professors.length > 0 &&
                            ` · ${listOf(twin.professors.map(personName))}`}
                          <span className="ml-1.5">
                            <SectionChangeBadge
                              changes={changes}
                              course={twin.course}
                              id={twin.id}
                              compact
                            />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <ChangesFootnote
        shown={hasAnyBadge}
        at={changes?.at || offering.collectedAt}
      />
      {reviewsPublished && (
        <div className="border-t border-line pt-2">
          <OpinionSources
            opinions={picks.flatMap(({ course, professors }) =>
              professors.flatMap((name) => reviews.opinions(course, name)),
            )}
          />
        </div>
      )}
    </div>
  );
}
