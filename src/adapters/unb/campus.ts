/** The value the owner's Python prototype used; UnB publishes no official travel time. */
const BETWEEN_CAMPUSES = 90;

export function travelMinutes(from: string, to: string): number {
  const unknown = from === "unknown" || to === "unknown";
  return from === to || unknown ? 0 : BETWEEN_CAMPUSES;
}
