# Feature Specification: The Degree and Its Curriculum

**Feature Branch**: `feat/degree-curriculum` · **Created**: 2026-12-20 · **Issue**: #129
**Input**: the owner, 2026-12-20: "besides reading the transcript to see the pending courses of the curriculum, also be able to set the desired curriculum, like choosing Software Engineering" · **Data**: `gradear-dados` #5 (`data/curriculum/*.json`, schema `curriculum.schema.json`)

## User Stories

1. **Choose the degree (P1)**: "Meu curso" on the first screen and in Histórico: pick the degree and the version of its curriculum, the one in force first, with the year it came into force (`effectiveFrom`) and the optional hours the degree asks for (`minElectiveHours`).
2. **Found by itself (P1)**: with a transcript read, the curriculum is found by the `curriculum` line of the transcript; the student may switch to another and go back.
3. **Without a transcript (P1)**: mark by name what was passed, level by level ("Marcar o 1º nível inteiro").
4. **See what is left (P1)**: the mandatory courses still to take, by suggested level; the ones with a section this term get a touch to choose; the ones without say "Sem turma em 2027.1" (or the campus where they have one). Hours left of mandatory and of optional courses. Optional courses apart, collapsed.
5. **Nothing by itself**: no course enters the selection until the student touches it.

## Requirements

- **FR-601**: the curricula are published in `public/data/curricula.json`, a file of their own, read only when "Meu curso" opens; `term.json` does not grow.
- **FR-602**: without `data/curriculum` in the data repository the build goes on, no file is published and the screen says the curricula were not loaded yet.
- **FR-603**: after the first opening the curricula work offline (service worker, network first, kept copy); the install does not depend on them.
- **FR-604**: a course counts as done when passed, when the transcript's equivalences say so, or when every code of one of the curriculum's own equivalent lists was passed.
- **FR-605**: privacy: the curriculum read from the transcript stays in this browser; only one picked by hand goes to the address (`m=6360-2`); addresses without it keep working. Choosing the same one the transcript names takes it off the address.
- **FR-606**: only tokens of `globals.css`; touch targets of 44 px; phone first (360 to 430 px); light and dark; keyboard and screen reader (labelled selects, `aria-pressed`, regions).

## Out of scope

- Prerequisites between courses of the curriculum (shown nowhere yet; the engine still reads the catalogue's).
- Min/max hours per term from the curriculum (the search keeps its own range).
- Equivalents of the curriculum counting as a section this term (only the course itself).
- The "Meu curso" shortcut in the rail.
