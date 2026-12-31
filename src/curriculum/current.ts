import { type Curriculum } from "./read";

/**
 * The codes of the versions in force now: the newest of all and, where the shift is known, the
 * newest of each shift (ADR 0065). Two degree codes without a known shift do not get one each: the
 * other may be a degree that no longer takes students. A version without a number is never one of
 * them: the copy it comes from does not say it is in force (ADR 0066). `versions` comes with the
 * newest first.
 */
export function currentVersions(
  versions: readonly Curriculum[],
  year: number,
  shiftOf: (code: string) => string | null,
): ReadonlySet<string> {
  const inForce = versions.filter(
    ({ inForceFrom, unnumbered }) => !unnumbered && (inForceFrom ?? 0) <= year,
  );
  const seen = new Set<string>();
  const newestOfItsShift = ({ code }: Curriculum) => {
    const shift = shiftOf(code);
    if (shift === null || seen.has(shift)) return false;
    seen.add(shift);
    return true;
  };
  return new Set(
    [...inForce.slice(0, 1), ...inForce.filter(newestOfItsShift)].map(
      ({ code }) => code,
    ),
  );
}
