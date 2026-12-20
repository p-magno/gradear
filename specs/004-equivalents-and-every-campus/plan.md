# Implementation Plan: Every Campus and Equivalent Courses

**Spec**: `spec.md` · **Decisions**: ADRs 0002, 0011, 0016, 0030, 0031

## Data

- `gradear-dados` publishes one offering file per unit and `data/catalog/components.json` (code, name, unit, `equivalents`, `prerequisites`).
- The build joins the units into one public file. The FCTE's 229 sections take 7 KB compressed, so about 7,000 sections should take some 200 KB, read once and kept by the service worker. Splitting per unit waits for a measurement above 300 KB.
- The public file carries only the equivalences whose two sides matter: X offered or pending, Y with a section this term.

## Engine

A `Candidate` is today one course with its sections. It gains the accepted alternatives as sections that declare what they fulfil:

```ts
interface Section {
  // …
  /** Courses this Section counts as; its own course when absent. */
  readonly fulfils?: readonly string[];
}
```

- A section that fulfils two wanted courses is offered once, at the first of them; when it is picked, the search skips the others.
- Credits count the course actually taken.
- `compatible` already cuts Gama and Darcy Ribeiro on the same day without 90 minutes between them, so no new constraint is needed.
- The brute-force property test that guards the generator is extended with alternatives.

## Screen

- Course search shows unit and campus; a campus control sits above the list ("Só Gama" by default).
- Under a course: "Também dá no Darcy: Circuitos Digitais (CIC0094), 3 turmas. Vale por Teoria e Prática." and the button "Aceitar".
- Schedules, week and export show the alternative with the course it replaces.

## Order

1. Catalogue and units in `gradear-dados`.
2. Join the units, search with campus, campus control (v1, before the classmates' test).
3. Alternatives in the engine, test first.
4. Suggestion and acceptance on the screen; address and browser storage.
5. Check the Software Engineering equivalences by hand on SIGAA.
