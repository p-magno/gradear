import { useSyncExternalStore } from "react";
import type { Choices } from "../planner/choices";

export interface TourState {
  readonly step: number;
  /**
   * What the student had before the example courses came in, with the campuses the example was
   * made for; null when it was not needed.
   */
  readonly before: Choices | null;
  /** The example courses, to know if the student changed them on the way. */
  readonly lent: string;
  /** The campuses where no example fits, to not look for one again at every render. */
  readonly without?: string;
}

/** Only in memory: a reload ends the tour, and it never starts by itself. */
let tour: TourState | null = null;
const listeners = new Set<() => void>();

export function setTour(next: TourState | null) {
  tour = next;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function useTourState(): TourState | null {
  return useSyncExternalStore(
    subscribe,
    () => tour,
    () => null,
  );
}

/** Whether the tour is on screen: nothing else speaks over it. */
export const useTourOn = () => useTourState() !== null;
