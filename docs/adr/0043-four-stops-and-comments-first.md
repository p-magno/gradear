# 0043. Four stops, the past apart from the plan, and comments first

- **Date:** 2026-12-22
- **Status:** Accepted. The owner tried a local version and approved it on 2026-12-22, asking for the deck as the first view of question 3.
- **Relates to:** ADR 0010, ADR 0032, ADR 0034, ADR 0039, ADR 0040 and ADR 0042. It replaces the way ADR 0010 and ADR 0034 show the sources.

The owner tried the site as a newcomer. He could not tell whether to mark the courses he had passed or the ones he wanted, the import of the transcript was not in the first step, the name of each source beside each number crowded the screen, and the comments did not help where the week is chosen.

## The owner's decisions

1. **Two steps instead of one.** First what was already passed (the PDF, by hand, or skip it), then what to take this term.
2. **Comments first.** One rating and the total, then the sentences. The sources are named on one page only.
3. **The rating of the professors stays a weight.** No filter; a professor without reviews stays neutral.
4. **Comments also in the deck,** where the week is judged.
5. **A final project is not a class that opens sections,** so it is never announced as one that is missing.
6. **Question 3 opens on the deck.** "Por horário" is one touch away, and the choice is kept while the tab is open.
7. **Everything goes to the site together,** after he validates it.

**His reason:** the comments matter more than where they came from, and the instructions could be put to better use.

## Rules

Delegated by the owner, reversible.

- Four stops: "Já cursei", "Quero pegar", "Achar a grade", "Levar ao SIGAA". The stepper, the menu and the tour use the same words in the same order. Inside the guided path the funnel takes its place, so progress is not said twice.
- "Meu curso" only marks what was passed. What is left moved to "Quero pegar", by the semester the curriculum suggests. SIGAA calls it "nível"; the site says "semestre".
- A course without a section is one line ("Sem turma em 2027.1: …"), not a row with a dead button.
- Final projects, internships and extension without a section go to "Fora da grade de horários", with how the enrollment is asked for. The data have no field for it, so the name of the course decides (`src/curriculum/activity.ts`). When the unit does open a section, it is a course like any other: 27 of the 129 mandatory final projects have one in 2027.1.
- The public offering does not say which unit gives a course, so every missing course was announced as "not loaded yet". The units now come from the curricula.
- Beside the card of the deck, two tabs: "Docentes" and "Pesos e nota". The section that changed since the last card comes first. Each professor shows at most two sentences, one of each side when students disagree. Who has no review takes one line for all.
- The numbers of the sources are added up, each weighed by its answers. A sentence without a number comes from one person; the page of the sources says so.
- The example of the tour has up to two courses with comments, of the main department, so that a newcomer sees a real opinion in the deck. The first screen keeps the week with the best score.

## Considered Options

- The transcript and the wish on the same screen, side by side: shorter, and the confusion stays.
- A question before everything ("Você tem o PDF?"): each student sees less, and there are two paths to keep.
- The sources behind a touch on each professor: one more button on every professor, for something few people look for.
- A minimum rating as a filter: refused by the owner, as the weight already exists.
- The comments inside the card, under the week: tried first; on a computer they fell below the fold.

## Update on 2026-12-24

Every sentence now tells its count, "Relato de uma pessoa" or "N relatos", never "N pessoas", as the data do not tell who wrote each one (delegated by the owner, reversible); this replaces the rule that a sentence without a number comes from one person.
