import type { Transcript } from "../transcript/types";

/** The codes the transcript counts as taken, or null when no transcript was read. */
export function completedCodes(
  transcript: Transcript | null,
): Set<string> | null {
  if (!transcript) return null;
  return new Set([
    ...transcript.courses
      .filter(({ completed }) => completed)
      .map((c) => c.code),
    ...transcript.equivalences.map(({ fulfilled }) => fulfilled),
  ]);
}

/** Only the courses the transcript lists as taken: what the catalogue may count one step from. */
export function directCodes(transcript: Transcript | null): Set<string> | null {
  if (!transcript) return null;
  return new Set(
    transcript.courses.filter(({ completed }) => completed).map((c) => c.code),
  );
}
