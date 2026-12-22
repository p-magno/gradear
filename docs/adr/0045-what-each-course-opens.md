# 0045. What each course opens

- **Date:** 2026-12-22
- **Status:** Accepted
- **Relates to:** ADR 0002, ADR 0026, ADR 0031, ADR 0041, ADR 0043

"Quero pegar" lists what is left of the degree, but not which of those courses hold the others back. The criterion `unlocks` (ADR 0026) exists to weigh that and never had data: the screen said "falta o currículo", while the curricula were already on the site.

## Decision

Delegated by the owner, reversible. The owner asked for the idea to be built; the rules below were chosen while writing it.

- Each course left shows how many pending mandatory courses wait for it, the whole chain included ("Abre 7 disciplinas"). A touch names them: "Abre já" and "Vem depois". A course that opens nothing says nothing.
- A course that has no section this term has no row to touch, so the number goes beside its name.
- **Locked** is a pending mandatory course with no alternative of prerequisites met. The curriculum says what it asks for; when it says nothing, the catalogue does; when neither published it, the course is left out, since unknown is never "none".
- **With more than one alternative, each course named in any of them opens it.** "Abre já" means that one whole alternative is met by passing this course alone. Anything else is "Vem depois": it also asks for another course, or for one further down the chain.
- What was passed counts as in ADR 0041 (the same name under another code, an equivalent in either direction) and an equivalent counts one step, from what was taken (ADR 0031). Names are now compared without the accents, in the notice of ADR 0041 too.
- An old code in the published list is replaced by the course of the curriculum that stands for it: `FGA0030` asks for `FGA0147`, and today's course is `FGA0146`. An equivalent from outside the curriculum counts only when the student chose it.
- The same list feeds the criterion, so the number on the screen and the score never disagree. It stays at the level "A" that it already had.
- Nothing is cut and no course is hidden. Without a curriculum, the criterion does not count, as before.

## Consequences

- With a curriculum, `unlocks` takes 4 of about 37 points of weight, so most scores go down a little: the value is the share of all the locked courses, and one term opens a few. With every course required, all schedules open the same and the order stays.
- The curricula (about 2 MB compressed) are now also read on opening the site when the student's course is known, and not only by "Meu curso" and "Quero pegar". Who told no course downloads nothing more.
- A long list of prerequisites (an internship asks for 29 courses) with several equivalents each could make millions of combinations. Above 64, only the first way to have each course is kept.
- The data are the ones of ADR 0041, with the same gaps: a course with no published prerequisites is never counted as opened.

## Considered Options

- **A course opens another only when every alternative needs it:** stricter, but it would say nothing where the criterion gives points, and the student passes every mandatory course anyway.
- **Only the direct ones, without the chain:** simpler, and hides what makes a course urgent.
- **The whole map of the curriculum as a picture:** it exists elsewhere, and is hard to read on a phone.
- **Measure `unlocks` against the most a term could open:** scores would not go down, but it changes an existing criterion. Open for the owner.
