import type { ProfessorChoices, Stance } from "../../planner/professors";
import type { CriterionId, Shift } from "../../criteria/criteria";
import { KNOWN_CAMPUSES } from "../../adapters/unb/campus";
import { type WeekMask, EMPTY_WEEK } from "../../engine/week-mask";
import { type Tier, CRITERION_IDS, TIERS } from "../../scoring/weights";
import { isUnnumberedCode } from "../../curriculum/unnumbered";
import type { Wanted } from "./course-picker";

const PANEL_SLUGS = {
  start: "inicio",
  guide: "caminho",
  ready: "pronta",
  courses: "disciplinas",
  professors: "docentes",
  schedules: "grades",
  week: "semana",
  compare: "comparar",
  priorities: "prioridades",
  history: "historico",
  campus: "campus",
  equivalents: "equivalentes",
  degree: "curso",
} as const;
export type Panel = keyof typeof PANEL_SLUGS;
const PANELS = Object.keys(PANEL_SLUGS) as Panel[];

/** Everything the student decides; the address of the page carries it (ADR 0005). */
export interface Choices {
  readonly panel: Panel | null;
  readonly selected: string | null;
  readonly wanted: readonly Wanted[];
  readonly avoid: WeekMask;
  readonly tiers: Readonly<Record<CriterionId, Tier>>;
  readonly shift: Shift | null;
  /** By Course, the only Section accepted. */
  readonly pinned: Readonly<Record<string, string>>;
  /** Keys of Schedules, as `scheduleKey` writes them. */
  readonly favourites: readonly string[];
  /** Who the student wants and avoids, by Course; a shared link carries it too (ADR 0053). */
  readonly professors: ProfessorChoices;
  /**
   * Campuses whose Sections may enter the Schedules, in the order of `KNOWN_CAMPUSES`. Empty while
   * neither the degree nor the student decided them (ADR 0058); the workspace never gives it empty.
   */
  readonly campuses: readonly string[];
  /** Keys of the equivalent alternatives accepted (ADR 0031), as `alternativesFor` writes them. */
  readonly alternatives: readonly string[];
  /**
   * The Curriculum the student picked by hand, as "6360/2" or, without a number, as
   * "direito-bacharelado-2019.2" (ADR 0066); the one in the transcript stays off the address.
   */
  readonly curriculum: string | null;
}

export const NO_CHOICES: Choices = {
  panel: null,
  selected: null,
  wanted: [],
  avoid: EMPTY_WEEK,
  tiers: {
    noWeekend: "S",
    professorRating: "S",
    avoidedSlots: "S",
    freeLunch: "A",
    fewGaps: "A",
    freeDays: "A",
    preferredShift: "A",
    unlocks: "A",
    shortRuns: "B",
    compactDays: "B",
    seatsLeft: "C",
    difficultyBalance: "C",
  },
  shift: null,
  pinned: {},
  favourites: [],
  professors: {},
  campuses: [],
  alternatives: [],
  curriculum: null,
};

const SHIFTS: readonly Shift[] = ["morning", "afternoon", "evening"];
const COURSE = /^([A-Z]{2,6}\d{3,4})(~?)$/;
const ALTERNATIVE = /^[A-Z]{2,6}\d{3,4}$/;
const SECTION = /^[A-Z]{2,6}\d{3,4}-\w{1,6}$/;
const PROFESSOR = /^([A-Z]{2,6}\d{3,4})-([qe])-([\p{L}\p{M} .'’-]{2,80})$/u;
const STANCES: Record<string, Stance> = { q: "want", e: "avoid" };
const CURRICULUM = /^(\d{3,6})-(\d+)$/;
const WEEK = /^[0-9a-f]{1,4}(\.[0-9a-f]{1,4}){5}$/;

/**
 * Written after the "#", which the browser never sends to a server. Short names because the
 * address is meant to be shared: d(isciplinas), e(vitar), p(rioridades), t(urno), f(ixadas)
 * g(rades favoritas), (d)o(centes que quer ou evita), c(ampi aceitos), q(ual equivalente aceito), m(atriz do curso), s(eção) and a(berta).
 */
export function toHash(choices: Choices): string {
  const {
    wanted,
    avoid,
    tiers,
    shift,
    pinned,
    favourites,
    professors,
    campuses,
    alternatives,
    curriculum,
    panel,
    selected,
  } = choices;
  const parts = [
    ["d", wanted.map((w) => w.code + (w.required ? "" : "~")).join(",")],
    [
      "e",
      avoid.some((day) => day !== 0)
        ? avoid.map((day) => day.toString(16)).join(".")
        : "",
    ],
    [
      "p",
      CRITERION_IDS.filter((id) => tiers[id] !== NO_CHOICES.tiers[id])
        .map((id) => `${id}.${tiers[id]}`)
        .join("_"),
    ],
    ["t", shift ?? ""],
    [
      "f",
      Object.entries(pinned)
        .map((pin) => pin.join("-"))
        .join(","),
    ],
    ["g", favourites.map((key) => key.replaceAll("+", ".")).join(",")],
    [
      "o",
      Object.entries(professors)
        .flatMap(([course, stances]) =>
          Object.entries(stances).map(
            ([name, stance]) =>
              `${course}-${stance === "want" ? "q" : "e"}-${encodeURIComponent(name).replaceAll("%20", "+")}`,
          ),
        )
        .join(","),
    ],
    ["c", campuses.join(".")],
    ["q", alternatives.map((key) => key.replaceAll("+", ".")).join(",")],
    ["m", curriculum?.replace("/", "-") ?? ""],
    ["s", panel ? PANEL_SLUGS[panel] : ""],
    ["a", selected?.replaceAll("+", ".") ?? ""],
  ].filter(([, value]) => value !== "");
  return parts.length === 0
    ? ""
    : `#${parts.map((part) => part.join("=")).join("&")}`;
}

function readSchedule(value: string): string | null {
  const picks = value.split(".");
  return picks.every((pick) => SECTION.test(pick)) ? picks.join("+") : null;
}

function readAlternative(value: string): string | null {
  const codes = value.split(".");
  return codes.every((code) => ALTERNATIVE.test(code)) ? codes.join("+") : null;
}

/** Only the form is checked here: the text counts when `findCurriculum` finds a loaded one for it. */
function readCurriculum(value: string): string | null {
  const [, degree, version] = CURRICULUM.exec(value) ?? [];
  if (degree) return `${degree}/${version}`;
  return isUnnumberedCode(value) ? value : null;
}

function readProfessors(items: readonly string[]): ProfessorChoices {
  const read: Record<string, Record<string, Stance>> = {};
  for (const item of items) {
    const [, course, stance, name] = PROFESSOR.exec(item) ?? [];
    if (course) read[course] = { ...read[course], [name]: STANCES[stance] };
  }
  return read;
}

/** Anyone can edit an address, so each piece is checked and the odd ones are left out. */
export function fromHash(hash: string): Choices {
  const parts = new URLSearchParams(hash.replace(/^#/, ""));
  const list = (name: string, separator = ",") =>
    (parts.get(name) ?? "").split(separator).filter(Boolean);

  const wanted = new Map<string, Wanted>();
  for (const item of list("d")) {
    const [, code, optional] = COURSE.exec(item) ?? [];
    if (code && !wanted.has(code)) {
      wanted.set(code, { code, required: optional === "" });
    }
  }
  const avoid = parts.get("e") ?? "";
  const accepted = KNOWN_CAMPUSES.filter((campus) =>
    list("c", ".").includes(campus),
  );
  const changed = list("p", "_")
    .map((item) => item.split("."))
    .filter(
      ([id, tier]) =>
        CRITERION_IDS.includes(id as CriterionId) && Object.hasOwn(TIERS, tier),
    );
  return {
    panel:
      PANELS.find((panel) => PANEL_SLUGS[panel] === parts.get("s")) ?? null,
    selected: readSchedule(parts.get("a") ?? ""),
    wanted: [...wanted.values()],
    avoid: WEEK.test(avoid)
      ? (avoid.split(".").map((day) => parseInt(day, 16)) as [...WeekMask])
      : EMPTY_WEEK,
    tiers: { ...NO_CHOICES.tiers, ...Object.fromEntries(changed) },
    shift: SHIFTS.find((shift) => shift === parts.get("t")) ?? null,
    pinned: Object.fromEntries(
      list("f")
        .filter((item) => SECTION.test(item))
        .map((item) => item.split("-")),
    ),
    favourites: list("g")
      .map(readSchedule)
      .filter((key) => key !== null),
    professors: readProfessors(list("o")),
    campuses: accepted,
    alternatives: [
      ...new Set(
        list("q")
          .map(readAlternative)
          .filter((key) => key !== null),
      ),
    ],
    curriculum: readCurriculum(parts.get("m") ?? ""),
  };
}
