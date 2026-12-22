import { useMemo } from "react";
import { isActivity } from "../../curriculum/activity";
import {
  type Offer,
  fulfilmentsIn,
  hoursOf,
  offerOf,
  pendingByLevel,
} from "../../curriculum/progress";
import {
  type Curriculum,
  type CurriculumCourse,
  degreesOf,
  findCurriculum,
} from "../../curriculum/read";
import {
  coverageOf,
  loadedUnits,
  unitsInCurricula,
} from "../../equivalents/units";
import { takenOf } from "../planner/use-transcript";
import { useWorkspace } from "../planner/workspace";

/** The Curriculum the student is in and what is left of it, for the screens that show it. */
export function useDegree(curricula: readonly Curriculum[]) {
  const { offering, catalog, choices, record, names } = useWorkspace();
  const degrees = useMemo(() => degreesOf(curricula), [curricula]);
  const fromTranscript = findCurriculum(curricula, record.curriculum);
  const active =
    findCurriculum(curricula, choices.curriculum) ?? fromTranscript;
  const offered = useMemo(
    () => new Map(offering.courses.map((course) => [course.code, course])),
    [offering],
  );
  /** The public offering does not name the units: the curricula and the catalogue do. */
  const loaded = useMemo(
    () =>
      new Set([
        ...unitsInCurricula(curricula, offered),
        ...loadedUnits({
          courses: offering.courses.map(
            ({ code }) => catalog.courses.get(code) ?? {},
          ),
        }),
      ]),
    [curricula, offered, offering, catalog],
  );
  const progress = useMemo(() => {
    const done = new Set(record.passed);
    const taken = takenOf(record);
    return {
      fulfilled: active
        ? fulfilmentsIn(active, done, taken)
        : new Map<string, readonly string[]>(),
      pending: active ? pendingByLevel(active, done, taken) : [],
      hours: active ? hoursOf(active, done, taken) : null,
    };
  }, [active, record]);
  /** The offering and the catalogue write the accents; the curriculum may not. */
  const nameOf = ({ code, name }: Pick<CurriculumCourse, "code" | "name">) =>
    names.get(code) ?? name;
  const offerAt = ({ code, name, unit }: CurriculumCourse): Offer =>
    offerOf(
      code,
      offered,
      choices.campuses,
      coverageOf(unit, loaded),
      isActivity(name),
    );
  return {
    degrees,
    active,
    fromTranscript,
    offered,
    nameOf,
    offerAt,
    ...progress,
  };
}

/** "3º semestre": where the Curriculum suggests the course (SIGAA calls it "nível"). */
export const semesterName = (term: number | null) =>
  term === null ? "Sem semestre fixo" : `${term}º semestre`;
