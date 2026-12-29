import { type Seen, readSeen, seenText } from "../../news/section-news";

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

/** The Courses left come from the transcript: erasing one erases the other. */
export function clearSeen() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Blocked storage: there is nothing to erase.
  }
}
