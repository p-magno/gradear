# 0042. A tour over the real screens

- **Date:** 2026-12-22
- **Status:** Accepted
- **Relates to:** ADR 0012, ADR 0032 and ADR 0040

The owner asked to try the site as someone who arrives with nothing and wants to learn what it does. Nothing on the first screen told of the priorities, the deck, the kept weeks, the record or the opinions about professors.

## Decision

Delegated by the owner, reversible.

- Six steps, in the order of an enrollment, in a card at the foot of the screen. The screen behind it is the real one and works.
- It never starts by itself. The first screen offers it, and the menu keeps it ("Conhecer o site").
- With an empty list, it brings the courses of the example week. They leave at the end, unless the student changed them or asks to keep them; weights, campuses and every other choice made on the way stay. A list that already has courses is never touched.
- Nothing is stored: a reload ends the tour. The example courses then stay on the list, as with "Ver esta semana".
- **Amended on 2026-12-24** (asked for by the owner; the form was delegated and is reversible): seven steps. After the wish, one step says that the student chooses the campuses and that an equivalent at another campus shows up in "Quero pegar"; it frames the campuses, because the panel of equivalents is empty when no course has one, and who turns away the campus of the example gets another example.

## Considered Options

- A window with pictures before the site: it is skipped, and the pictures age with each change.
- Starting by itself on the first visit: it stands between the student and the enrollment.
- A library of tours: a dependency for one card and one frame.
- A video only: it shows, but the student does not try. It may come later beside the tour.
