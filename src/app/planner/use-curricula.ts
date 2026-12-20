import { useEffect, useState } from "react";
import {
  type Curriculum,
  readCurricula,
  refusedIn,
} from "../../curriculum/read";

export type CurriculaState =
  | { readonly status: "loading" }
  /** No file: the data repository has none yet, or the device is offline and never opened it. */
  | { readonly status: "missing" }
  | {
      readonly status: "ready";
      readonly curricula: readonly Curriculum[];
      readonly sample: boolean;
      /** Codes of the curricula in the file that could not be read: told, never shown empty. */
      readonly refused: readonly string[];
    };

/**
 * Reads `/data/curricula.json`, a file of its own that only the choice of the degree asks for:
 * term.json stays small for everybody else. The service worker keeps it for the next time.
 */
export function useCurricula(): CurriculaState {
  const [state, setState] = useState<CurriculaState>({ status: "loading" });
  useEffect(() => {
    let active = true;
    fetch("/data/curricula.json")
      .then((response) => {
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return response.json();
      })
      .then((data) => {
        if (!active) return;
        const curricula = readCurricula(data);
        setState(
          curricula.length > 0
            ? {
                status: "ready",
                curricula,
                sample: data?.sample === true,
                refused: refusedIn(data),
              }
            : { status: "missing" },
        );
      })
      .catch(() => active && setState({ status: "missing" }));
    return () => {
      active = false;
    };
  }, []);
  return state;
}
