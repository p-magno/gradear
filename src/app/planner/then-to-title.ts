import { flushSync } from "react-dom";

/** A way out of a dead end: a course to let go, hours to free, a section to unpin. */
export const COURSE_BUTTON =
  "min-h-11 rounded-control border border-line-strong bg-surface px-3 py-2 text-left text-sm md:min-h-9";

/**
 * For a button that leaves the screen with what it changes: the focus goes to the title, already
 * with its new text, which is what a screen reader reads. By its id: `title` may still hold the
 * one of a hidden panel when the address opened this one.
 */
export function thenToTitle(change: () => void) {
  flushSync(change);
  document.getElementById("panel-title")?.focus({ preventScroll: true });
}
