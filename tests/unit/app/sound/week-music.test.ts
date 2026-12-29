import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import {
  type Area,
  BANDS,
  type Band,
  INSTRUMENTS,
  PERCUSSION,
  areaOf,
  unitsWithoutBand,
} from "../../../../src/app/sound/bands";
import { recordingsOf } from "../../../../src/app/sound/recordings";
import {
  DAY_LENGTH,
  type MusicNote,
  RULE,
  SIGNATURE_LENGTH,
  areaOfWeek,
  melodyOf,
  weekMusic,
} from "../../../../src/app/sound/week-music";
import type { Section } from "../../../../src/engine/section";

const section = (course: string, times: string, id = "01"): Section => ({
  course,
  id,
  campus: "darcy-ribeiro",
  room: null,
  seats: null,
  professors: [],
  ...parseMeetingTimes(times),
});
const bands = Object.entries(BANDS) as [Area, Band][];
/** A course of each area. */
const COURSE: Record<Area, string> = {
  exact: "MAT0025",
  engineering: "FGA0158",
  health: "FMD0019",
  nature: "BOT0008",
  humanities: "HIS0084",
  education: "PED0060",
  society: "FDD0013",
  letters: "LET0312",
  arts: "MUS1054",
  design: "PRO0011",
};
const day = (notes: readonly MusicNote[], n: number) =>
  notes.filter(({ at }) => Math.floor(at / DAY_LENGTH) === n);
const END = 6 * DAY_LENGTH;
const signatureOf = (picks: Section[]) =>
  weekMusic(picks).notes.filter(({ at }) => at >= END);

describe("the area of a schedule", () => {
  it("covers every unit of the offering of 2027.1", () => {
    const units =
      "ADM BOT CBH CCA CDS CEL CEN CER CET CFS CIC COM DAN DAP DIN DSC ECL ECO EFL ELA ENC ENE ENF ENM EPR EST FAC FAR FAU FAV FCE FCI FCS FCTE FCTS FDD FED FEF FGA FIL FIT FMD FTD FUP GEA GEM GPP HIS ICB ICE ICH IDA IFD IGD ILD IPD IQD IRI JOR LET LIP MAT MTC MUS NUT ODT PAD PCL PED POL PPB PRO PST SER SOL TAU TEC TEF TEL VIS ZOO";
    expect(units.split(" ").filter((unit) => !areaOf(`${unit}0001`))).toEqual(
      [],
    );
    expect(areaOf("XYZ0001")).toBeNull();
    // The build asks the same of the real offering.
    expect(unitsWithoutBand(["MAT0025", "XYZ0001", "XYZ0002"])).toEqual([
      "XYZ",
    ]);
  });

  it("is the one with most hours of class, and not most courses", () => {
    const long = section("FMD0019", "23456M1234");
    const short = [section("MAT0025", "2T2"), section("MAT0026", "3T2")];
    expect(areaOfWeek([...short, long])).toBe("health");
    expect(areaOfWeek(short)).toBe("exact");
  });

  it("does not depend on the order of the courses, even in a draw", () => {
    const a = section("MAT0025", "2M12");
    const b = section("HIS0084", "3M12");
    expect(areaOfWeek([a, b])).toBe(areaOfWeek([b, a]));
  });

  it("exists without a time and without a known unit", () => {
    const untimed = { ...section("MUS1054", "2M12"), meetings: [] };
    expect(areaOfWeek([untimed])).toBe("arts");
    expect(areaOfWeek([section("XYZ0001", "2M12")])).toBe("humanities");
    expect(areaOfWeek([section("XYZ0001", "2M12"), untimed])).toBe("arts");
  });
});

describe("the melody of a course", () => {
  it("is five notes, the first at once, always the same", () => {
    const melody = melodyOf("MAT0025");
    expect(melody).toHaveLength(5);
    expect(melody[0].place).toBe(0);
    expect(melodyOf("MAT0025")).toEqual(melody);
    expect(melodyOf("MAT0026")).not.toEqual(melody);
  });

  it("stays inside its places and never repeats a note at once", () => {
    for (let n = 0; n < 500; n++) {
      const melody = melodyOf(`TST${n}`);
      melody.forEach(({ place, step }, i) => {
        expect(step).toBeGreaterThanOrEqual(0);
        expect(step).toBeLessThanOrEqual(9);
        expect(place).toBeLessThanOrEqual(7);
        if (i === 0) return;
        expect(place).toBeGreaterThan(melody[i - 1].place);
        expect(step).not.toBe(melody[i - 1].step);
      });
    }
  });
});

describe("the music of a schedule", () => {
  const picks = [section("MAT0025", "246M12"), section("CIC0004", "35T23")];

  it("lasts 15 seconds in every area, so two of them can be played together", () => {
    expect(END + SIGNATURE_LENGTH).toBe(15);
    for (const [area] of bands) {
      const music = weekMusic([section(COURSE[area], "2M12 6N12")]);
      expect(music.area).toBe(area);
      const ends = music.notes.map(
        (n) => n.at + (n.pitch === null ? 0 : n.length),
      );
      expect(Math.max(...ends)).toBeLessThanOrEqual(15);
      expect(Math.min(...music.notes.map(({ at }) => at))).toBe(0);
    }
  });

  it("is the same whatever the order of the courses", () => {
    expect(weekMusic([...picks].reverse())).toEqual(weekMusic(picks));
  });

  it("changes with the section, with the hour and with the course", () => {
    const other = (pick: Section) =>
      JSON.stringify(weekMusic([pick, picks[1]]).notes);
    const own = JSON.stringify(weekMusic(picks).notes);
    expect(other(section("MAT0025", "246M12", "02"))).not.toBe(own);
    expect(other(section("MAT0025", "246M34"))).not.toBe(own);
    expect(other(section("MAT0026", "246M12"))).not.toBe(own);
  });

  it("closes with notes of its own, that a change of section alone changes", () => {
    expect(signatureOf([section("MAT0025", "2M12")])).toEqual(
      signatureOf([section("MAT0025", "4T45")]),
    );
    expect(signatureOf([section("MAT0025", "2M12")])).not.toEqual(
      signatureOf([section("MAT0025", "2M12", "02")]),
    );
  });

  it("sings a class in its hour: later in the day, later in the two seconds", () => {
    const sung = (times: string) =>
      day(weekMusic([section("FGA0158", times)]).notes, 0)
        .filter((n) => n.plays === "marimba" && n.loud === 1)
        .map(({ at }) => at)[0];
    expect(sung("2M12")).toBe(0);
    expect(sung("2T23")).toBeGreaterThan(sung("2M34"));
    expect(sung("2N34")).toBe(1);
  });

  it("puts a second melody in another octave while the first one lasts", () => {
    const one = section("FGA0158", "2M12");
    const lead = (own: Section[]) =>
      day(weekMusic(own).notes, 0).filter(
        (n) => n.plays === "marimba" && n.loud >= 0.57,
      );
    const alone = lead([
      { ...one, course: "FGA0071", ...parseMeetingTimes("2M34") },
    ]);
    const both = lead([
      one,
      { ...one, course: "FGA0071", ...parseMeetingTimes("2M34") },
    ]);
    const first = alone[0];
    expect(both).toContainEqual({
      ...first,
      pitch: (first.pitch ?? 0) + 12,
      loud: 0.7,
    });
  });

  it("makes a free day the party: the whole chord off the beat", () => {
    const { notes } = weekMusic([section("FGA0158", "2M12")]);
    const lead = (n: number) =>
      day(notes, n).filter((x) => x.plays === "marimba");
    const times = lead(1).map(({ at }) => at - DAY_LENGTH);
    expect([...new Set(times)]).toEqual([0.25, 0.75, 1.25]);
    expect(times).toHaveLength(9);
    expect(lead(0).map(({ at }) => at)).not.toEqual(times);
  });

  // A changed line here is another music for a schedule somebody already shared: it needs a new
  // rule, and not a new number in this test.
  it("is frozen for rule 1", () => {
    expect(RULE).toBe(1);
    const print = (own: Section[]) =>
      createHash("sha256")
        .update(
          JSON.stringify(
            weekMusic(own).notes.map((n) => [
              n.plays,
              n.pitch,
              n.at.toFixed(3),
              n.pitch === null ? 0 : n.length.toFixed(3),
            ]),
          ),
        )
        .digest("hex")
        .slice(0, 12);
    expect(
      Object.fromEntries(
        bands.map(([area]) => [
          area,
          print([
            section(COURSE[area], "24M1234"),
            section("EST0027", "3N12", "02"),
          ]),
        ]),
      ),
    ).toMatchInlineSnapshot(`
      {
        "arts": "99421d872c50",
        "design": "e1c683b08ffa",
        "education": "84200f2d1135",
        "engineering": "b840c4954c37",
        "exact": "408649b8f9bc",
        "health": "78ab1563338d",
        "humanities": "9d57657b4465",
        "letters": "54822fd14ec4",
        "nature": "ebd54c99364c",
        "society": "51d52a302fc9",
      }
    `);
  });
});

describe("the bands", () => {
  it.each(bands)("%s has no two notes that clash", (_, { scale }) => {
    const wrapped = [...scale, scale[0] + 12];
    wrapped.slice(1).forEach((note, i) => {
      expect(note - wrapped[i]).toBeGreaterThanOrEqual(2);
    });
  });

  it.each(bands)("%s keeps its steps inside the day", (_, band) => {
    const steps = [
      ...band.parts.flatMap((part) => part.steps),
      ...Object.values(band.beat).flat(),
    ];
    for (const step of steps) {
      expect(Number.isInteger(step)).toBe(true);
      expect(step).toBeLessThan(band.steps);
    }
  });

  it("have a melody instrument each", () => {
    const leads = bands.map(([, { lead }]) => lead.plays);
    expect(new Set(leads).size).toBe(bands.length);
  });
});

describe("the recordings", () => {
  const files = Object.entries(INSTRUMENTS).flatMap(([name, { pitches }]) =>
    pitches.map((_, i) => `${name}_${i + 1}`),
  );
  files.push(...Object.keys(PERCUSSION));
  const size = (file: string) => statSync(`public/sounds/${file}.mp3`).size;

  it("are exactly the files of the site, each with its origin written", () => {
    const names = readdirSync("public/sounds")
      .filter((name) => name.endsWith(".mp3"))
      .map((name) => name.replace(".mp3", ""));
    expect(names.sort()).toEqual([...files].sort());
    const credits = readFileSync("public/sounds/CREDITS.md", "utf8");
    expect(files.filter((f) => !credits.includes(`| ${f} `))).toEqual([]);
  });

  it("come with their licence", () => {
    const licence = readFileSync("public/sounds/LICENSE.txt", "utf8");
    expect(licence).toContain("CC0 1.0 Universal");
    expect(licence).toContain("Public License Fallback");
  });

  it.each(bands)("of %s take less than 110 KB", (area) => {
    const picks = [
      section(COURSE[area], "2M12 3T23 4N12"),
      section("EST0027", "2M34"),
    ];
    const total = recordingsOf(weekMusic(picks))
      .map(size)
      .reduce((a, b) => a + b, 0);
    expect(total).toBeLessThan(110 * 1024);
  });
});
