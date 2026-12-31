import {
  type OpenedCourse,
  type Seen,
  markShown,
  readSeen,
  seenText,
} from "../../news/section-news";

/** The Sections as the student last saw them, on the device only (ADR 0063). */
const KEY = "gradear.seen";

export function loadSeen(term: string): Seen {
  try {
    return readSeen(localStorage.getItem(KEY), term);
  } catch {
    return {};
  }
}

export function saveSeen(seen: Seen, term: string) {
  const text = seenText(seen, term);
  try {
    if (localStorage.getItem(KEY) !== text) localStorage.setItem(KEY, text);
  } catch {
    // No room for the new list: comparing with the old one would tell the same news forever.
    clearSeen();
  }
}

/** Marks the new Sections the card showed, so that it celebrates each one only once. */
export function saveShown(opened: readonly OpenedCourse[], term: string) {
  const seen = loadSeen(term);
  const marked = markShown(seen, opened);
  if (marked === seen) return;
  try {
    localStorage.setItem(KEY, seenText(marked, term));
  } catch {
    // No room for the mark: the list stays as it was, and the card may celebrate again.
  }
}

/** The Courses left come from the transcript: erasing one erases the other. */
export function clearSeen() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Blocked storage: there is nothing to erase.
  }
}
