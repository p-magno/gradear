import type { Section } from "../engine/section";
import { describePlace, personName, spansOf } from "../text/format";

const ZONE = "America/Sao_Paulo";
/** Brasília has had no daylight saving time since 2019. */
const OFFSET_HOURS = 3;

/** RFC 5545 reserves these characters inside a text value. */
function text(value: string): string {
  return value.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, "\\n");
}

function compact(date: string, time: string): string {
  return `${date.replaceAll("-", "")}T${time.replace(":", "")}00`;
}

/** The first date on or after `from` that falls on `day` (0 is Monday). */
function firstOn(from: string, day: number): string {
  const date = new Date(`${from}T12:00:00Z`);
  const monday = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() + ((day - monday + 7) % 7));
  return date.toISOString().slice(0, 10);
}

/** The end of the last day of the term, in UTC, as RRULE wants it. */
function until(last: string): string {
  const end = new Date(`${last}T23:59:59Z`);
  end.setUTCHours(end.getUTCHours() + OFFSET_HOURS);
  return `${end.toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;
}

/** One weekly event per class, from the first to the last day of the term. */
export function scheduleToIcs(
  picks: readonly Section[],
  names: ReadonlyMap<string, string>,
  dates: { first: string; last: string },
): string {
  const events = picks.flatMap((section) =>
    spansOf(section.meetings).map(({ day, starts, ends }) => {
      const date = firstOn(dates.first, day);
      const name = names.get(section.course) ?? section.course;
      const teachers = section.professors.map(personName).join(", ");
      return [
        "BEGIN:VEVENT",
        `UID:${dates.first}-${section.course}-${section.id}-${day}-${starts.replace(":", "")}@gradear`,
        `DTSTAMP:${compact(dates.first, "00:00")}Z`,
        `DTSTART;TZID=${ZONE}:${compact(date, starts)}`,
        `DTEND;TZID=${ZONE}:${compact(date, ends)}`,
        `RRULE:FREQ=WEEKLY;UNTIL=${until(dates.last)}`,
        `SUMMARY:${text(name)}`,
        `LOCATION:${text(describePlace(section))}`,
        `DESCRIPTION:${text(`${section.course} turma ${section.id}${teachers ? ` · ${teachers}` : ""}`)}`,
        "END:VEVENT",
      ];
    }),
  );
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Gradear//pt-BR",
    "CALSCALE:GREGORIAN",
    "BEGIN:VTIMEZONE",
    `TZID:${ZONE}`,
    "BEGIN:STANDARD",
    "DTSTART:19700101T000000",
    "TZOFFSETFROM:-0300",
    "TZOFFSETTO:-0300",
    "TZNAME:-03",
    "END:STANDARD",
    "END:VTIMEZONE",
    ...events.flat(),
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
