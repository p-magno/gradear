const MAX = 16;
const MARKERS: readonly [RegExp, string][] = [
  [/^Teoria d[aeo]s? /i, "T"],
  [/^Laborat[óo]rio d[aeo]s? /i, "L"],
  [/^Pr[áa]tica d[aeo]s? /i, "P"],
];
const QUALIFIER = / (aplicad[oa]s?|para|em|com) .*$/i;
const OF_CLAUSE = / d[aeo]s? \S+(?= \S+$|$)/i;
const NUMBER = /^(\d+|[IVX]+)$/;

const VOWEL = /[aeiouáàâãéêíóôõú]/i;

/** The shortest start of the word (5 letters or more) that ends before a vowel. */
function stem(word: string): string {
  for (let end = 5; end < word.length; end += 1) {
    if (!VOWEL.test(word[end - 1]) && VOWEL.test(word[end])) {
      return `${word.slice(0, end)}.`;
    }
  }
  return word;
}

function abbreviate(words: string[], limit: number): string[] {
  const out = [...words];
  const order = out
    .map((word, index) => ({ word, index }))
    .filter(({ word }) => word.length > 6 && !NUMBER.test(word))
    .sort((a, b) => b.word.length - a.word.length);
  for (const { word, index } of order) {
    if (out.join(" ").length <= limit) break;
    out[index] = stem(word);
  }
  return out;
}

function fit(base: string, dropClauses: boolean): string {
  let text = base;
  if (text.length > MAX && dropClauses) text = text.replace(QUALIFIER, "");
  if (text.length > MAX && dropClauses) text = text.replace(OF_CLAUSE, "");
  if (text.length > MAX) text = abbreviate(text.split(" "), MAX).join(" ");
  return text.length > MAX ? `${text.slice(0, MAX - 1)}…` : text;
}

function split(name: string): { base: string; marker: string } {
  let base = name.trim().replace(/\s+/g, " ");
  let marker = "";
  for (const [pattern, letter] of MARKERS) {
    if (pattern.test(base)) {
      base = base.replace(pattern, "");
      marker = ` (${letter})`;
      break;
    }
  }
  return { base, marker };
}

/** A name a student recognises at a glance, up to about 16 characters. */
export function shortName(name: string): string {
  const { base, marker } = split(name);
  return fit(base, true) + marker;
}

/** The same letters, whatever the accents: "TRANSFERENCIA" and "Transferência" read alike. */
const plain = (text: string) =>
  text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** How wide each letter of the site's font is in semibold, in em; every other one takes 0.6. */
const WIDTHS = new Map(
  (
    [
      ["ijl.,", 0.27],
      ["()fIrt-", 0.38],
      ["cgjsvxyzLJ", 0.51],
      ["aehknouFT", 0.56],
      ["DGHNOQU", 0.68],
      ["wM", 0.79],
      ["mW…", 0.88],
    ] as const
  ).flatMap(([letters, width]) =>
    [...letters].map((letter) => [letter, width] as const),
  ),
);

/** The width of a word, in em. */
export function widthOf(word: string): number {
  return [...word.normalize("NFD").replace(/\p{M}/gu, "")].reduce(
    (sum, letter) => sum + (WIDTHS.get(letter) ?? 0.6),
    0,
  );
}

/**
 * What fits the narrowest column of the week in letters of 9 px: a screen 360 px wide that also
 * loses 15 px to a scroll bar.
 */
const NARROW = 3.4;

/**
 * Cuts a word that is wider than `max`: at the stem a student recognises or, `late`, as far as it
 * fits. A cut word ends after a consonant and with a dot.
 */
function cut(word: string, max: number, late: boolean): string {
  // "Arquit.…" and "Operacio…" were already cut once: one mark is enough.
  const letters = word.replace(/\.?…$|\.$/, "");
  const whole = letters === word;
  if (letters.startsWith("(") || NUMBER.test(letters)) return word;
  const as = whole ? word : `${letters}.`;
  if (widthOf(as) <= max) return as;
  const short = stem(letters);
  if (!late && short !== letters && widthOf(short) <= max) return short;
  let end = letters.length - 1;
  while (
    end > 3 &&
    (widthOf(`${letters.slice(0, end)}.`) > max || VOWEL.test(letters[end - 1]))
  )
    end -= 1;
  return `${letters.slice(0, end)}.`;
}

/** Each word by itself; a hyphen is a place to go to the next line, so both sides count apart. */
const cutAll = (name: string, max: number, late = false) =>
  name
    // Nothing of the last word was left: the mark alone says nothing.
    .replace(/ …$/, "")
    .split(/([ -])/)
    .map((word) => cut(word, max, late))
    .join("");

/**
 * The names of a week for its narrow columns, by the short name of each: a long word is cut where
 * it can be read, never wherever the line ends. Two courses never end with the same name: then
 * their words are cut later, up to where they differ.
 */
export function narrowNames(names: Iterable<string>): Map<string, string> {
  const all = [...new Set(names)];
  const out = new Map(all.map((name) => [name, cutAll(name, NARROW)]));
  const alike = (name: string) => {
    const read = plain(out.get(name) ?? name);
    return all.filter((other) => plain(out.get(other) ?? other) === read);
  };
  for (const name of all) {
    const same = alike(name);
    if (same.length < 2) continue;
    const widest = Math.max(...same.map(widthOf));
    let max = NARROW;
    do {
      max += 0.3;
      for (const other of same) {
        out.set(other, max > widest ? other : cutAll(other, max, true));
      }
    } while (max <= widest && same.some((other) => alike(other).length > 1));
  }
  return out;
}

/** Short names for a set of subjects; no two of them are the same. */
export function shortNames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const { base, marker } = split(name);
    const candidates = [fit(base, true), fit(base, false), base].map(
      (text) => text + marker,
    );
    const free = candidates.find((text) => !used.has(plain(text)));
    let chosen = free ?? candidates[0];
    for (let n = 2; used.has(plain(chosen)); n += 1)
      chosen = `${candidates[0]} ${n}`;
    used.add(plain(chosen));
    return chosen;
  });
}
