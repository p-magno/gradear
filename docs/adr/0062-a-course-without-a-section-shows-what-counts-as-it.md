# 0062. A course without a section shows what counts as it

- **Date:** 2026-12-29
- **Status:** Accepted
- **Relates to:** ADR 0030, ADR 0031, ADR 0036, ADR 0051, ADR 0058

"Falta no seu curso" ends each semester with "Sem turma em 2027.1" and the names of the mandatory courses that nobody offers. For the student the line says that there is nothing to do this term. That is often wrong: when UnB replaces a course, the new one counts as the old one, and it is the new one that has sections.

Read on 2026-12-29, over the 351 curricula of the site:

| Mandatory courses with "Sem turma em 2027.1" | How many |
|---|---|
| All of them | 492 |
| The site already knew another course with sections that counts as it, and did not say so | 50 |
| The site knows others that count as it, and none has a section | 214 |
| Nothing counts as it, according to the open file of UnB of 28/03/2022 | 223 |
| Not in the catalog | 5 |

The 223 are not final either. TEL0006 is one of them: SIGAA has accepted TEL0191 in its place since 19/07/2026, and the file of 2022 cannot know that.

## Decision

Asked for by the owner. The details below are delegated by the owner, reversible.

**With another course that counts as it and has sections**

- The course leaves the line "Sem turma" and gets a row of its own, with the other course, its campus, how many sections it has and the same button to accept it as in the screen of equivalents (ADR 0031). Nothing enters the calculation before the student accepts it.
- The rules are the ones that already existed, from `alternativesFor`: the equivalence is not read backwards nor in a chain, and one that asks for two courses only appears when both have sections, with the notice that both cannot be accepted yet.
- The number of sections is the one of the accepted campuses (ADR 0058). A course given only on another campus appears with that campus, and the notice that accepting it brings the campus into the search.
- The origin is on the row: "Conferida no SIGAA em …" when it was checked (ADR 0036), or "pela lista da UnB de 28/03/2022" when it was not.
- "Aceitar" puts the course of that row on the list, also when the other course counts as a second one that is already there. The screen of equivalents keeps its own rule, where the touch is on the equivalent and not on a course.
- "Tirar" undoes what "Aceitar" did in that row. The missing course leaves the list, unless another accepted one still counts as it. The equivalent leaves too, unless a second course on the list has no section of its own and depends on it.
- The semester counts it ("· 1 com equivalente") and comes open like one with sections.
- When the student already took one that counts as it, the row says only that, with nothing to accept. It is not counted and does not open the semester.

**With nothing to take its place**

- The line says the day of the list: "Sem turma em 2027.1, na lista de 19/12/2026".
- One notice for the whole screen, never one per line (ADR 0051), says that other sections may still open and links to the public search of SIGAA. It does not say when the site is updated, because no date is promised.
- The same notice says that the equivalences not checked on SIGAA come from a list of 28/03/2022, and links to the page where the student sees whether another course is accepted. It disappears when every course of the notice was checked.

## Consequences

- The screen only shows what the data knows. TEL0006 shows TEL0191 after the check enters `verified.json` of gradear-dados; until then it stays on the line, now with the date and the way to check.
- The notice speaks of the equivalences not yet checked, and not of one course. The file of the site leaves out the courses without sections and without equivalences, so the page cannot tell "none in 2022" from "not in the catalog". Telling them apart would change the format of the data.
- The day is the oldest one among the units, which may be earlier than the day of the unit of that course. It never makes the list look newer than it is.
- An equivalence in the file of 2022 may have ended since. That is why its date is on the row, and the button does not say that SIGAA will accept it.
- The links go to the search pages of SIGAA and not to the course: those pages have no address per course.

## Considered Options

- **A link to the screen of equivalents on the "Sem turma" line.** Smaller, and the student would still have to put on the list a course that nobody offers to find out that another one counts as it.
- **Accept the equivalent by itself.** Nothing to touch, and against ADR 0031: the student decides, and a list of 2022 may be wrong.
- **A date of 2022 beside each course.** More exact and repeated up to dozens of times on one screen, which ADR 0051 already refused.
- **Do nothing and check the 492 on SIGAA.** The check goes on in gradear-dados, a few at a time. The screen has to be right before it ends.
