import { type Shift, shiftOf } from "../../adapters/unb/shifts";
import type { Curriculum } from "../../curriculum/read";
import type { Unnumbered } from "../../curriculum/unnumbered";

const SHIFT: Record<Shift, string> = { day: "diurno", night: "noturno" };
const TYPE: Record<NonNullable<Unnumbered["type"]>, string> = {
  bachelor: "bacharelado",
  teaching: "licenciatura",
};

const shiftName = (code: string) => {
  const shift = shiftOf(code);
  return shift && SHIFT[shift];
};
const words = (...list: (string | false | null)[]) =>
  list.filter(Boolean).join(" ");

/** "6360/2"; without a number, the term and what tells it apart: "2019.2 bacharelado". */
function ownName({ code, unnumbered }: Curriculum): string {
  if (!unnumbered) return code;
  const { term, type } = unnumbered;
  return words(term, shiftName(code), type && TYPE[type]);
}

/** How the screen calls a version; no two of `versions`, those of the degree, read the same. */
export function versionName(
  version: Curriculum,
  versions: readonly Curriculum[],
): string {
  const name = ownName(version);
  const twins = versions.filter((other) => ownName(other) === name);
  const place = twins.findIndex(({ code }) => code === version.code);
  return place > 0 ? `${name} (${place + 1})` : name;
}

/** The option of the list: "8150/1 noturno (atual)", "6360/1" or "2019.2 bacharelado". */
export function versionLabel(
  version: Curriculum,
  versions: readonly Curriculum[],
  current: boolean,
): string {
  return words(
    versionName(version, versions),
    !version.unnumbered && shiftName(version.code),
    current && "(atual)",
  );
}
