# 0065. The shift beside the curriculum code

- **Date:** 2026-12-31
- **Status:** Accepted
- **Relates to:** ADR 0011 (what is specific to UnB stays apart), ADR 0058

## Context

"Meu curso" joins the curricula by the name of the degree. Some degrees have one code for the day and another for the night: Administração is 8117 by day and 8150 by night. The field "Matriz" showed only the code, and "(atual)" went to a single version of each name, the 8117/1. A student of the night who picked the degree by its name got the curriculum of the day without noticing.

The data has no shift. What tells one from the other is the first part of the code.

## The owner's decision

- Write "diurno" or "noturno" beside the code, only when an official document of UnB confirms that code. Without one, the screen stays as it was. The shift is never deduced from the number of semesters.
- Put "(atual)" on the newest version of each shift, in the degrees with a confirmed shift. In the others the rule does not change: a mark for every degree code would fall on codes that no longer take students.

## Where the shift is kept

Delegated by the owner, reversible.

1. **A small table in this repository** (`src/adapters/unb/shifts.ts`), with the code, the shift, the link of the document and where to read it there. Chosen: twelve rows that seldom change, and each one can be checked by whoever reads the code.
2. **A field in `gradear-dados`.** It would travel with the curriculum, but it changes the schema, the collector and the published file for the same twelve facts. The table can move there later: only `shiftOf` reads it.
3. **Reading it from SIGAA.** SIGAA writes the shift of the degree, not beside the code of the curriculum, and would need a new collector.

## Confirmed codes

| Degree | Day | Night | Document |
| --- | --- | --- | --- |
| Administração | 8117 | 8150 | Course projects of the department (2018), page 4 of each |
| Artes Cênicas | 5711 | 5720 | Course projects of the department, pages 1 and 7 of each |
| Ciências Biológicas | | 2259 | Course project of the institute (2024), page 2 |
| Filosofia | 3336 | 3352 | Page "Currículo" of the department |
| Física | | 1147 | Course project of the institute (2018), page 4 |
| História | 3417 | 3476 | Course projects of the department, page 1 of each |
| Matemática | 1325 | 1368 | Course project of the department (2019), pages 1, 7 and 17 |

The links are in the table of the code. A document that tells the shift without the code confirms nothing: that is why Letras - Português, Serviço Social and Arquitetura stay without a shift for now.

## Consequences

- The version chosen when the student picks the degree by its name is the same as before, and so is the one of the transcript, of the address and of a saved week. In Administração it is still the 8117/1, now written "8117/1 diurno (atual)" with "8150/1 noturno (atual)" in the same list.
- In a degree where only one shift is confirmed, the newest version of all keeps the mark it had, even without a shift, and the confirmed one gets its own: Física shows "1112/2 (atual)" and "1147/1 noturno (atual)".
- The two codes of História have no version that reaches the screen today; they are ready for when one does.
- A new code needs its document. A link that dies does not take the shift off, but whoever changes the row should look for the new address.
