# 0067. The credit limit of the curriculum

- **Date:** 2026-12-31
- **Status:** Accepted
- **Amends:** [ADR 0061](0061-say-what-clashes-and-let-more-than-one-course-go.md)
- **Relates to:** ADR 0016, ADR 0038, ADR 0049

## Context

The same ceiling of 32 credits ruled out eight terms of Medicina in the 2027.1 offering. On 31 December, 201 of the 351 published curricula allowed fewer than 32 credits, 49 allowed exactly 32, 28 allowed more and 73 gave no maximum. At eab8bfd the reader accepted 173 entries and excluded 105 with negative version numbers and 73 with codes starting with `nf-`. The highest accepted limit was still 64 credits.

## Decision

The owner decided to remove the fixed limit, including for students who have yet to pick a degree. “Acredito que seja válido aumentar também para quem não escolheu o curso, porque esse limite não faz sentido”.

Treat a maximum below 15 hours as missing because no whole credit fits. Divide the chosen curriculum's `maxHoursPerTerm` by 15 and round down. Use the highest published limit when the degree or its maximum is unknown, including while the file loads and after a failed download. This fallback, currently 64 credits, is “delegado por mim, reversível”. The current degree and version determine the limit on every search, including the example week and the tour.

The delivery choice was “delegada por mim, reversível”. During static rendering, read the same `public/data/curricula.json` that the build serves. Compute the maximum over the curricula that `readCurricula` accepts, so a rejected version cannot set a limit for everyone. Send only the largest credit count in the page. Fail the build if the file is missing, unreadable or contains no valid maximum. ADR 0016 ties these static files to the deployment.

Both explanations for excess credits name the source of the limit. The second wording, “Nenhuma disciplina da lista cabe sozinha: a sua matriz permite até N créditos por semestre. Troque alguma.”, is “delegada, reversível”. Both explanations keep Gradear as the subject when the published maximum applies.

## Options for delivering the maximum

1. **Compute it at build time (adopted).** The page gets one number. No extra request or public file format change. A separate publication of the curricula would require revisiting this choice.
2. **Add a field to term.json.** The number would travel with the offering, but this changes the published format.
3. **Fetch curricula.json for every search without a degree.** This adds about 2.05 MB compressed to the first such visit and requires the file to be available.
4. **Keep the old limit without a degree.** No change to loading, but students without a degree still lose the same choices.

## Consequences

Only new searches apply the ceiling. Reopening a saved week or a shared address still checks the sections, required courses, campuses and clashes. It allows a previous choice above the new maximum, including a swap of sections of the same course. Replanning after enrollment keeps granted sections pinned. A new search can find no solution with those pins.

For each curriculum and suggested term with mandatory courses, the comparison used the courses on offer at the home campuses, keeping full sections only when no seat was available for that course. Of 3,022 such pairs, eight gained schedules and none lost all schedules. The gains were terms 3, 5, 9, 10 and 11 of Medicina 7111/1 and terms 9, 10 and 11 of 7111/2. Both versions of Engenharia de Software retain 32 credits.
