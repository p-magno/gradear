# Feature Specification: Every Campus and Equivalent Courses

**Feature Branch**: `004-equivalents-and-every-campus` · **Created**: 2026-12-19 · **Milestone**: `v1` (sections), `v1.1` (equivalents)
**Input**: "if I want to take an equivalent course at Darcy, show automatically what is equivalent and which courses I can take on other campuses"

## Facts behind it (checked on 2026-12-19)

- The site has only the 133 courses the FCTE offers. Calculus 1, Physics 1 and programming belong to other departments, so they are missing even when taught at Gama.
- UnB's open data portal publishes prerequisites and equivalences of every course (CC BY, expressions of 2022-03-28). 8 of the 133 FCTE courses have an equivalent outside Gama: `FGA0157` accepts `EST0023`, and `CIC0094` counts for both `FGA0071` and `FGA0073`.
- Only 22% of the pairs are valid in both directions. An equivalence may ask for two courses together.
- SIGAA's firewall blocks automatic access. The block is not worked around: pages come from the owner's own searches or from a source UnB allows.

## User Stories

1. **Every course of UnB (P1, v1)**: the student finds any undergraduate course of 2027.1, from any unit, with its campus.
   - **Given** a course with sections on several campuses, **When** it is chosen, **Then** only the student's campus enters the schedules until another one is accepted.
2. **See the alternatives (P1, v1.1)**: under each wanted or pending course, "Também dá no Darcy: …" with the number of sections.
   - **Given** X accepts Y, **When** Y has sections, **Then** Y is suggested under X; X is never suggested under Y unless the data say so.
   - **Given** X accepts Y and Z together, **Then** both appear as one alternative.
   - **Given** no section of Y this term, **Then** the line says so and nothing can be accepted.
   - **Given** a transcript was read and it does not meet Y's prerequisites, **Then** the line says what is missing and Y cannot be accepted; without a transcript, the prerequisites are shown.
   - **Given** the campus of Y's sections was not published, **Then** the line says "campus não informado" instead of naming one.
3. **Accept one (P1, v1.1)**: after accepting, a schedule may have X or its equivalent, never both, and travel time between campuses still cuts the impossible ones.
   - **Given** X is required, **Then** every schedule has X or an accepted equivalent; **Given** X is "Se couber", **Then** a schedule may have neither.
   - **Given** Y counts for X1 and X2 and both are wanted, **Then** a single section of Y fulfils the two, and no schedule has Y together with X1, X2 or another alternative that also counts for one of them.
   - **Given** a section of X is pinned, **Then** no alternative to X enters the schedules until it is unpinned.
   - **Given** Y was already passed, even with no section this term, **Then** X counts as passed.
4. **Trust (P1, v1.1)**: the line shows the source and its date, and tells the student to confirm on SIGAA before enrolling.

## Requirements

- **FR-001**: no schedule contains a campus the student did not accept.
- **FR-002**: an equivalence is never inferred, reversed or chained (A→B and B→C do not give A→C).
- **FR-003**: "unknown" (course newer than the data) is shown differently from "has no equivalent".
- **FR-005**: credits are those of the course actually taken.
- **FR-004**: accepted alternatives go in the address and in the browser, like the other choices.

## Owner's decisions (2026-12-19)

Whole university instead of the departments only; suggestions the student accepts; official source, Software Engineering checked first; sections before the classmates' test and equivalents right after.

## Decided without a question (delegated, reversible)

- The default campus is Gama, with a visible control to accept others.
- The public list does not show seats reserved for other degrees, so the section details say "pode haver vagas reservadas: confira no SIGAA" for sections of other units.
- An alternative made of two courses together is shown, but cannot be accepted in the first cut: none of the eight FCTE cases needs it.
