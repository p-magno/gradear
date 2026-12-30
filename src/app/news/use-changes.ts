import { useEffect, useState } from "react";
import {
  type BaselineChanges,
  emptyBaselineChanges,
  readBaselineChanges,
} from "../../news/baseline-changes";

/**
 * Fetches `/data/changes.json` without blocking the schedules. Missing, offline or invalid data
 * leaves the site working normally with no badges (ADR 0064).
 */
export function useChanges(term: string): BaselineChanges {
  const [changes, setChanges] = useState<BaselineChanges>(() =>
    emptyBaselineChanges(term),
  );
  useEffect(() => {
    let active = true;
    Promise.resolve(
      typeof fetch === "function" ? fetch("/data/changes.json") : null,
    )
      .then((response) => (response?.ok ? response.json() : null))
      .then((data) => {
        if (active) setChanges(readBaselineChanges(data, term));
      })
      .catch(() => {
        if (active) setChanges(emptyBaselineChanges(term));
      });
    return () => {
      active = false;
    };
  }, [term]);
  return changes;
}
