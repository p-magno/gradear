import { listOf, personName } from "../../text/format";

/** Said wherever a week with someone the student avoided appears (ADR 0053). */
export function AvoidedNotice({ names }: { names: readonly string[] }) {
  if (names.length === 0) return null;
  return (
    <span className="block rounded-control bg-mid-soft px-2 py-1 text-sm text-mid">
      Com quem você evitou: {listOf(names.map(personName))}
    </span>
  );
}
