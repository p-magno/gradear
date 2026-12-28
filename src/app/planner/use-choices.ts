import { useCallback, useSyncExternalStore } from "react";
import { type Choices, NO_CHOICES, fromHash, toHash } from "./choices";

const SAVED = "gradear.choices";

/** The address wins: a shared link must open as it was sent. */
function readHash(): string {
  if (window.location.hash) return window.location.hash;
  try {
    return localStorage.getItem(SAVED) ?? "";
  } catch {
    return "";
  }
}

let lastHash = "";
let lastChoices = NO_CHOICES;

/** The same address always gives the same object, so React knows nothing changed. */
function snapshot(): Choices {
  const hash = readHash();
  if (hash !== lastHash) {
    lastHash = hash;
    lastChoices = fromHash(hash);
  }
  return lastChoices;
}

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
}

/** What changes, or how to tell it from the choices held at that moment. */
type Change = Partial<Choices> | ((now: Choices) => Partial<Choices>);

/** The choices live in the address of the page, and the last ones in this browser (ADR 0012). */
export function useChoices(): [Choices, (change: Change) => void] {
  const choices = useSyncExternalStore(subscribe, snapshot, () => NO_CHOICES);
  const choose = useCallback((change: Change) => {
    const now = snapshot();
    const next = {
      ...now,
      ...(typeof change === "function" ? change(now) : change),
    };
    const hash = toHash(next);
    try {
      localStorage.setItem(SAVED, hash);
    } catch {
      // Blocked storage: the address still carries the choices.
    }
    const { pathname, search } = window.location;
    window.history.replaceState(null, "", pathname + search + hash);
    // A panel or schedule change must not give the search new input references.
    lastHash = hash;
    lastChoices = next;
    window.dispatchEvent(new HashChangeEvent("hashchange"));
  }, []);
  return [choices, choose];
}
