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

/** The longest word that still fits a column of the week on a card. */
const NARROW = 7;

/** A short name for a narrow column: a long word is cut where it can be read, never in the middle. */
export function narrowName(name: string): string {
  return name
    .split(" ")
    .map((word) => (word.length > NARROW ? stem(word) : word))
    .join(" ");
}

/** Short names for a set of subjects; no two of them are the same. */
export function shortNames(names: readonly string[]): string[] {
  const used = new Set<string>();
  return names.map((name) => {
    const { base, marker } = split(name);
    const candidates = [fit(base, true), fit(base, false), base].map(
      (text) => text + marker,
    );
    const free = candidates.find((text) => !used.has(text));
    let chosen = free ?? candidates[0];
    for (let n = 2; used.has(chosen); n += 1) chosen = `${candidates[0]} ${n}`;
    used.add(chosen);
    return chosen;
  });
}
