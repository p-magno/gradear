import { extractPdfLines } from "../../transcript/pdf-lines";
import {
  type CourseStatus,
  type Equivalence,
  NotATranscriptError,
  type PendingCourse,
  type Transcript,
  type TranscriptCourse,
} from "../../transcript/types";

export { NotATranscriptError };

/** SIGAA status codes. The ones that count as taken are marked in `COMPLETED`. */
const STATUSES: Record<string, CourseStatus> = {
  APR: "approved",
  REP: "failed",
  REPF: "failed",
  REPMF: "failed",
  MATR: "enrolled",
  TRANC: "withdrawn",
  TR: "withdrawn",
  DISP: "waived",
  CUMP: "credited",
  EQV: "credited",
  INCORP: "credited",
};
const COMPLETED = new Set<CourseStatus>(["approved", "waived", "credited"]);
const KNOWN_CODES = Object.keys(STATUSES).sort((a, b) => b.length - a.length);

const CODE = String.raw`[A-Z]{2,4}\d{3,4}[A-Z]?`;
const FREQUENCY = String.raw`(?:\d{1,3},\d|--)`;
const MENTION = String.raw`[A-Z-]{1,3}[*#e]*`;

/** SIGAA's legend: optional, elective, equivalent or complementary course. */
const MARK = String.raw`[*#e&@§%]?`;
/** "2024.1 * TST0011 60 02 96,0 SS APR": the name comes after the code or on the line before. */
const DIRECT = new RegExp(
  String.raw`^(\d{4})[./-](\d)\s*${MARK}\s*(${CODE})(?:\s+(\S.*?))?\s+(\d{1,3})\s+(?:\d{2}|--)\s+${FREQUENCY}\s+(${MENTION})\s+([A-Z]+)$`,
);
/** "2024.1 NAME OF THE COURSE" */
const TERM_AND_NAME = /^(\d{4})[./-](\d)\s*([^\d\s].{2,})$/;
/** "09 APRTST0001 60 96,0 MS*", also after a professor on the same line. */
const DATA = new RegExp(
  String.raw`(?:^|\s)(?:\d{2}|--)\s+([A-Z]+(?:\s+[A-Z]+)?\d{3,4}[A-Z]?)\s+(\d{1,3})\s+${FREQUENCY}\s+(${MENTION})$`,
);
/** "TST0103 NAME OF THE COURSE Matriculado 60 h", in the list of pending mandatory courses. */
const PENDING = new RegExp(
  String.raw`^(${CODE})\s+(\S.*?)(\s+Matriculado)?\s+(\d{1,3})\s*h$`,
);
/** "Cumpriu TST0105 - NAME (60h) através de TST0106 - NAME (60h)" */
const FULFILLED = new RegExp(String.raw`^Cumpriu\s+(${CODE})\s`);
const THROUGH = "através de ";
const FIRST_CODE = new RegExp(String.raw`^(${CODE})\s`);
/** A label or a long number: the line may hold the CPF, the enrolment or a date, never a course name. */
const PERSONAL =
  /:|\d{3}|\b(?:CPF|RG|matr[ií]cula|nascimento|nome|discente)\b/i;
const HOURS_OF_PROFESSOR = /\(\s*\d+\s*h\s*\)/;
const TITLE = /^(?:Dra?|Me|Ma|MSc|Esp|Profa?)\.\s*/i;
const MENTIONS = new Set(["SS", "MS", "MM", "MI", "II", "SR"]);
const HEADING = /hist[óo]rico\s+escolar/i;
const OTHER_LABEL = String.raw`(?=\s+(?:Matr[ií]cula|CPF|Nome|IRA|MP|Per[ií]odo|Nascimento|Data[^:]*|Aluno\(a\)|Discente|Curso|Curr[ií]culo)\s*:|$)`;
const DEGREE = new RegExp(String.raw`Curso\s*:\s*(.+?)${OTHER_LABEL}`);
const CURRICULUM = new RegExp(
  String.raw`Curr[ií]culo\s*:\s*(.+?)${OTHER_LABEL}`,
);

/** Read with plain string searches: the line comes from a file, and a pattern could be made slow. */
function equivalenceOf(line: string): Equivalence | undefined {
  const fulfilled = FULFILLED.exec(line);
  const through = line.indexOf(THROUGH);
  if (!fulfilled || through < 0) return undefined;
  const by = FIRST_CODE.exec(line.slice(through + THROUGH.length));
  if (!by) return undefined;
  const printed = line.slice(fulfilled[0].length, through).trim();
  const hours = printed.lastIndexOf("(");
  const name =
    printed.startsWith("- ") && hours > 0 ? printed.slice(2, hours).trim() : "";
  return { fulfilled: fulfilled[1], ...(name && { name }), by: by[1] };
}

function mentionOf(raw: string): string | undefined {
  const mention = raw.split(/[*#e]/, 1)[0];
  return MENTIONS.has(mention) ? mention : undefined;
}

function professorsOf(text: string): string[] {
  return text
    .split(HOURS_OF_PROFESSOR)
    .slice(0, -1)
    .map((part) =>
      part
        .trim()
        .replace(/^[,;]/, "")
        .trimStart()
        .replace(/^e /, "")
        .replace(TITLE, ""),
    )
    .filter(
      (name) =>
        /^[A-ZÀ-Ý][A-ZÀ-Ý' .-]*[A-ZÀ-Ý]$/.test(name) && !PERSONAL.test(name),
    );
}

interface Pending {
  readonly professors: string[];
  readonly term: string;
  name: string;
}

function clean(line: string): string {
  return line.replaceAll("\u00a0", " ").replace(/\s+/g, " ").trim();
}

/** Splits "APRTST0001" or "APR TST0001" into status and code. */
function splitStatusAndCode(token: string): [string, string] | undefined {
  const [first, second] = token.split(" ");
  if (second) return [first, second];
  const status = KNOWN_CODES.find((known) =>
    new RegExp(`^${known}${CODE}$`).test(token),
  );
  return status ? [status, token.slice(status.length)] : undefined;
}

/**
 * Turns the text lines of a UnB SIGAA transcript into its courses.
 * The student's name, enrolment, CPF and birth date are never copied.
 * The mention stays on the device for the optional questionnaire (ADR 0009).
 */
export function parseTranscriptLines(rawLines: readonly string[]): Transcript {
  const lines = rawLines.map(clean).filter((line) => line !== "");
  const courses: TranscriptCourse[] = [];
  const pendingCourses: PendingCourse[] = [];
  const equivalences: Equivalence[] = [];
  const warnings: string[] = [];
  let degree: string | undefined;
  let curriculum: string | undefined;
  let pending: Pending | undefined;
  /** The last line that matched nothing: the name of a direct line comes from it. */
  let previous = "";

  const dropPending = () => {
    if (pending) {
      warnings.push(
        `No course code found for "${pending.name}" (${pending.term}); it was not read.`,
      );
      pending = undefined;
    }
  };

  const addCourse = (
    term: string,
    name: string,
    status: string,
    code: string,
    hours: string,
    professors: readonly string[],
    mention: string | undefined,
  ) => {
    const kind = STATUSES[status] ?? "unknown";
    if (kind === "unknown") {
      warnings.push(`Unknown status "${status}" for ${code} (${term}).`);
    }
    courses.push({
      code,
      name,
      hours: Number(hours),
      term,
      status: kind,
      ...(professors.length > 0 && { professors }),
      ...(mention && { mention }),
      completed: COMPLETED.has(kind),
    });
  };

  for (const line of lines) {
    degree ??= DEGREE.exec(line)?.[1];
    curriculum ??= CURRICULUM.exec(line)?.[1];

    const direct = DIRECT.exec(line);
    const named = direct ? undefined : TERM_AND_NAME.exec(line);
    const data = direct || named ? undefined : DATA.exec(line);
    const listed = PENDING.exec(line);
    const equivalence = equivalenceOf(line);
    if (direct) {
      dropPending();
      const [, year, half, code, sameLine, hours, mention, status] = direct;
      const name = sameLine ?? previous;
      if (!name) warnings.push(`No name found for ${code} (${year}.${half}).`);
      addCourse(
        `${year}.${half}`,
        name,
        status,
        code,
        hours,
        [],
        mentionOf(mention),
      );
    } else if (listed) {
      const [, code, name, enrolled, hours] = listed;
      pendingCourses.push({
        code,
        name,
        hours: Number(hours),
        enrolled: enrolled !== undefined,
      });
    } else if (equivalence) {
      equivalences.push(equivalence);
    } else if (named) {
      dropPending();
      pending = {
        term: `${named[1]}.${named[2]}`,
        name: named[3],
        professors: [],
      };
    } else if (data) {
      const split = splitStatusAndCode(data[1]);
      if (!pending) {
        // Never the line itself: it holds the mark and the professor.
        warnings.push("Course line without a term line; it was not read.");
      } else if (!split) {
        warnings.push(`Could not tell status and code apart in "${data[1]}".`);
        pending = undefined;
      } else {
        addCourse(
          pending.term,
          pending.name,
          split[0],
          split[1],
          data[2],
          [...pending.professors, ...professorsOf(line.slice(0, data.index))],
          mentionOf(data[3]),
        );
        pending = undefined;
      }
    } else if (pending && HOURS_OF_PROFESSOR.test(line)) {
      pending.professors.push(...professorsOf(line));
    } else if (
      pending &&
      !/\d/.test(line) &&
      line === line.toUpperCase() &&
      !HEADING.test(line)
    ) {
      pending.name += ` ${line}`;
    }
    const isLoose = !direct && !named && !data;
    previous =
      isLoose &&
      !HEADING.test(line) &&
      !HOURS_OF_PROFESSOR.test(line) &&
      !PERSONAL.test(line)
        ? line
        : "";
  }
  dropPending();

  if (courses.length === 0 && !lines.some((line) => HEADING.test(line))) {
    throw new NotATranscriptError("no course lines and no transcript heading");
  }
  return {
    courses,
    pending: pendingCourses,
    equivalences,
    ...(degree && { degree }),
    ...(curriculum && { curriculum }),
    warnings,
  };
}

/**
 * Reads a SIGAA transcript PDF on the device. Nothing is uploaded.
 * @throws NotATranscriptError when the file is not a PDF or not a transcript,
 * so the screen can offer typing the passed courses by hand.
 */
export async function readTranscript(file: Blob): Promise<Transcript> {
  let lines: string[];
  try {
    lines = await extractPdfLines(file);
  } catch (error) {
    throw new NotATranscriptError("the PDF could not be read", {
      cause: error,
    });
  }
  return parseTranscriptLines(lines);
}
