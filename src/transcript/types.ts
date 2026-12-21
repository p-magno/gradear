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
  /** As printed, title removed. */
  readonly professors?: readonly string[];
  /** SS, MS, MM, MI, II or SR. Stays on the device unless the student sends it (ADR 0009). */
  readonly mention?: string;
  readonly status: CourseStatus;
  /** True when the course counts as taken: approved, waived or credited. */
  readonly completed: boolean;
}

/** A mandatory course of the Curriculum that the transcript lists as not yet passed. */
export interface PendingCourse {
  readonly code: string;
  readonly name: string;
  readonly hours: number;
  /** True when the student is taking it in the current Term. */
  readonly enrolled: boolean;
}

/** A course of the Curriculum fulfilled by another one. */
export interface Equivalence {
  readonly fulfilled: string;
  /** Name of the fulfilled course, when the line prints it. */
  readonly name?: string;
  readonly by: string;
}

/** Academic record read on the device, without student identifiers (ADR 0009). */
export interface Transcript {
  readonly courses: readonly TranscriptCourse[];
  readonly pending: readonly PendingCourse[];
  readonly equivalences: readonly Equivalence[];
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
