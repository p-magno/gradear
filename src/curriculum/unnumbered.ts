import { type Curriculum } from "./read";

/**
 * What names a version whose code the student would not know (ADR 0066): a copy that never had the
 * number of SIGAA ("nf-direito-bacharelado-2019.2" in the data), or a version from before SIGAA,
 * with a negative number ("3417/-2"). The screen never shows either code.
 */
export interface Unnumbered {
  /** "2019.2": the term it came into force. */
  readonly term: string;
  /** Bacharelado or licenciatura, when the data tells. */
  readonly type: "bachelor" | "teaching" | null;
  /** A version from before SIGAA, that another one may have replaced. */
  readonly old: boolean;
}

interface Identity {
  /** What the choice and the address keep: never the "nf-" nor the negative number of the data. */
  readonly code: string;
  readonly unnumbered?: Unnumbered;
}

const NUMBERED = /(\d{3,6})\s*\/\s*(\d+)/;
const COPY = /^nf-([a-z][a-z0-9-]{0,119})-(\d{4}\.\d)$/;
const OLD = /^(\d{3,6})\/-(\d{1,3})$/;
const TERM = /^\d{4}\.\d$/;
const UNNUMBERED_CODE =
  /^(?:[a-z][a-z0-9-]{0,119}|\d{3,6}-antiga-\d{1,3})-\d{4}\.\d$/;

/** The type is the last word of the copy's code; one copy misspells it ("bacharelo"). */
function typeOf(words: string): Unnumbered["type"] {
  if (/-bacharel[a-z]*$/.test(words)) return "bachelor";
  return words.endsWith("-licenciatura") ? "teaching" : null;
}

export const isNumberedCode = (code: string) => NUMBERED.test(code);
export const isOldCode = (code: string) => OLD.test(code);
/** Whether the text has the form of a code given here; it only counts when a Curriculum has it. */
export const isUnnumberedCode = (code: string) => UNNUMBERED_CODE.test(code);

/** The code this site uses for the one in the data, or null when nothing could name the version. */
export function identityOf(
  code: string,
  effectiveFrom: unknown,
): Identity | null {
  if (isNumberedCode(code)) return { code: code.replace(/\s+/g, "") };
  const [, words, term] = COPY.exec(code) ?? [];
  if (words) {
    return {
      code: `${words}-${term}`,
      unnumbered: { term, type: typeOf(words), old: false },
    };
  }
  const [, degree, version] = OLD.exec(code) ?? [];
  if (!degree || typeof effectiveFrom !== "string") return null;
  if (!TERM.test(effectiveFrom)) return null;
  return {
    code: `${degree}-antiga-${version}-${effectiveFrom}`,
    unnumbered: { term: effectiveFrom, type: null, old: true },
  };
}

/** The degrees that have at least one version with the number of SIGAA. */
export function numberedDegrees(
  curricula: readonly Curriculum[],
): ReadonlySet<string> {
  return new Set(
    curricula
      .filter(({ unnumbered }) => !unnumbered)
      .map(({ degree }) => degree),
  );
}

/**
 * An old version only enters a degree with no version that has the number of SIGAA: where there is
 * one, the old one was replaced and would only be one more to pick by mistake (ADR 0066).
 */
export function withoutReplacedVersions(
  curricula: readonly Curriculum[],
): Curriculum[] {
  const numbered = numberedDegrees(curricula);
  return curricula.filter(
    ({ degree, unnumbered }) => !unnumbered?.old || !numbered.has(degree),
  );
}

/**
 * The order of two versions without a number: what the hours confirm before what nobody confirmed,
 * then the newest term. The code only settles a tie, so the order never depends on the file.
 */
export function newestUnnumbered(
  a: Curriculum & { unnumbered: Unnumbered },
  b: Curriculum & { unnumbered: Unnumbered },
): number {
  const doubt = ({ confidence }: Curriculum) =>
    Number(confidence === "unconfirmed");
  return (
    doubt(a) - doubt(b) ||
    b.unnumbered.term.localeCompare(a.unnumbered.term) ||
    a.code.localeCompare(b.code)
  );
}
