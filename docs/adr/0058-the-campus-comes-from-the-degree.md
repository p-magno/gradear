# 0058. The campus comes from the degree

- **Date:** 2026-12-28
- **Status:** Accepted
- **Amends:** 0030 (the default campus is Gama)

## Context

Only the sections of the accepted campuses enter the schedules, and until the student said otherwise that was Gama alone. The first student from outside the FCTE to try the site is in Letras, at Darcy Ribeiro: Organização da Educação Brasileira showed 1 section of 14, and Filologia Românica 1 showed none. He read it as missing data, and stopped there.

Of the 3,366 courses offered in 2027.1, 2,285 have no section in view for who is at Gama. The site already knew his degree, from the transcript.

## Options

1. **The campus of the degree**, read from the offering, until the student decides.
2. **Every campus accepted from the start.** Nothing is hidden, but the schedules mix campuses 90 minutes apart, and a student of the FCTE would have to turn three of them away.
3. **Ask for the campus on the first screen.** One more question for everybody, when the degree already answers it.
4. **Leave it as it is** and explain the filter better.

## Decision

Option 1. Delegated by the owner, reversible, as the default campus of ADR 0030 was.

- UnB does not publish the campus of a degree. It is the campus with sections of the largest number of its mandatory courses; the optional ones are read only when the mandatory ones tell nothing. A course counts once, however many sections it has.
- A campus with at least two thirds of the courses of the first one is accepted too: Gestão de Agronegócios has classes at Darcy Ribeiro and at Planaltina.
- What the student or a shared link decided always wins. When the student corrects the degree, the campus follows only if it was the degree that had chosen it.
- The campus is now written in the address once it is decided, Gama too, and with any list of courses, so a shared link opens the same week for a student of another campus. While the degree is still being read, it stays open.
- With no degree known, it is still Gama.

## Consequences

- The 351 curricula in the data give 294 at Darcy Ribeiro, 17 at Gama, 13 at Planaltina, 12 at Ceilândia and 2 at both Darcy Ribeiro and Planaltina; every degree of the FCTE stays at Gama. The other 13 have no section with a known campus, and stay as they were.
- Choices saved before this have no campus in them: they gain the one of the degree at the next visit.
- An old link without a campus, opened by a student whose transcript names a degree of another campus, opens at that campus instead of Gama.
- Who neither reads a transcript nor says the degree still starts at Gama.
