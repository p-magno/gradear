/** The value the owner's Python prototype used; UnB publishes no official travel time. */
const BETWEEN_CAMPUSES = 90;

export function travelMinutes(from: string, to: string): number {
  const unknown = from === "unknown" || to === "unknown";
  return from === to || unknown ? 0 : BETWEEN_CAMPUSES;
}

/** The campuses UnB publishes, in the order the screen lists them. */
export const KNOWN_CAMPUSES = [
  "gama",
  "darcy-ribeiro",
  "ceilandia",
  "planaltina",
] as const;

/** Where the student is until another campus is accepted (ADR 0030). */
export const DEFAULT_CAMPUSES: readonly string[] = ["gama"];

/** The Sections of the accepted campuses, and the ones whose campus nobody informed. */
export function inCampuses<Held extends { readonly campus: string }>(
  sections: readonly Held[],
  accepted: readonly string[],
): Held[] {
  return sections.filter(
    ({ campus }) => campus === "unknown" || accepted.includes(campus),
  );
}
