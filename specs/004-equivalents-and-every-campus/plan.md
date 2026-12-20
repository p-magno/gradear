# Implementation Plan: Every Campus and Equivalent Courses

**Spec**: `spec.md` · **Decisions**: ADRs 0002, 0011, 0016, 0030, 0031

## Data

- `gradear-dados` publishes one offering file per unit and `data/catalog/components.json` (code, name, unit, `equivalents`, `prerequisites`).
- The build joins the units into one public file. The FCTE's 229 sections take 7 KB compressed, so about 7,000 sections should take some 200 KB, read once and kept by the service worker. Splitting per unit waits for a measurement above 300 KB.
- The public file carries every equivalence of the courses offered this term and of the mandatory ones, even when Y has no section: the build does not know what the student already passed (ADR 0009), and the screen must tell "no section this term" from "unknown".

## Engine

A `Candidate` stops meaning "a wanted course" and becomes "something that can be taken". An accepted equivalent is one more candidate, with its own credits and sections, that declares what it counts as:

```ts
interface Candidate {
  readonly code: string;
  readonly credits: number;
  readonly sections: readonly Section[];
  /** The wanted courses it counts as; its own code when absent. */
  readonly fulfils?: readonly string[];
}
```

Two rules replace "at most one section per course":

1. **Nothing is fulfilled twice**: what the picks fulfil never overlaps. It forbids X with its equivalent, and two alternatives that share a course.
2. **Everything required is fulfilled**: the union of what the picks fulfil contains the required courses. "Se couber" asks for nothing.

Each wanted course is one bit, like the weekdays of ADR 0004: overlap is `covered & mask`, and a branch dies as soon as a required course can no longer be covered by what is left. Credits keep working as they are, because each candidate has its own.

- A pinned section wins: the planner leaves out the alternatives that count as a pinned course.
- `compatible` already cuts two campuses on the same day without 90 minutes between them. An unknown campus gives no travel time, so the screen warns about it.
- The brute-force property test that guards the generator is extended with overlapping alternatives.

## Screen

- Course search shows unit and campus; a campus control sits above the list ("Só Gama" by default).
- Under a course: "Também dá no Darcy: Circuitos Digitais (CIC0094), 3 turmas. Vale por Teoria e Prática." and the button "Aceitar".
- Schedules, week and export show the alternative with the course it replaces.

## Order

1. Catalogue and units in `gradear-dados`.
2. Join the units, search with campus, campus control (v1, before the classmates' test).
3. Alternatives in the engine, test first.
4. Check the Software Engineering equivalences by hand on SIGAA.
5. Suggestion and acceptance on the screen, with prerequisites; address and browser storage. It goes live after step 4.
