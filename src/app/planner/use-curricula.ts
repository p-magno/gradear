import { useEffect } from "react";
import {
  type Curriculum,
  readCurricula,
  refusedIn,
} from "../../curriculum/read";
import { useWorkspace } from "./workspace";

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

/** Reads `/data/curricula.json`; it never fails, it says that the file is missing. */
export async function loadCurricula(): Promise<CurriculaState> {
  try {
    const response = await fetch("/data/curricula.json");
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const curricula = readCurricula(data);
    if (curricula.length === 0) return { status: "missing" };
    return {
      status: "ready",
      curricula,
      sample: data?.sample === true,
      refused: refusedIn(data),
    };
  } catch {
    return { status: "missing" };
  }
}

/**
 * The curricula are a file of their own that only the choice of the degree asks for: term.json
 * stays small for everybody else. It is large, so it is read once, by the first screen that needs
 * it, and the workspace keeps it for the others.
 */
export function useCurricula(): CurriculaState {
  const { curricula, askCurricula } = useWorkspace();
  useEffect(() => askCurricula(), [askCurricula]);
  return curricula;
}
