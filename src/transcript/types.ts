export type CourseStatus =
  | "approved"
  | "failed"
  | "withdrawn"
  | "enrolled"
  | "waived"
  | "credited"
  | "unknown";

export interface TranscriptCourse {
  readonly code: string;
  readonly name: string;
  /** Workload in hours, as printed next to the course. */
  readonly hours: number;
  /** "2024.1" */
  readonly term: string;
  readonly status: CourseStatus;
  /** True when the course counts as taken: approved, waived or credited. */
  readonly completed: boolean;
}

/** What is kept of a transcript. Nothing about the student as a person. */
export interface Transcript {
  readonly courses: readonly TranscriptCourse[];
  readonly degree?: string;
  readonly curriculum?: string;
  /** Lines or values the reader could not understand; never dropped silently. */
  readonly warnings: readonly string[];
}

/** The file is not a readable transcript: the screen should offer typing the courses by hand. */
export class NotATranscriptError extends Error {
  constructor(reason: string, options?: ErrorOptions) {
    super(
      `This file is not a readable transcript (histórico escolar): ${reason}`,
      options,
    );
    this.name = "NotATranscriptError";
  }
}
