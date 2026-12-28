# 0031. Equivalent courses are suggested, and the student accepts them

- **Date:** 2026-12-19
- **Status:** Accepted

Under a wanted or pending course, Gradear shows the courses that count as it and have sections this term, with their campus. Nothing changes until the student accepts one. From then on each schedule has the course or the alternative, never both. One alternative may fulfil two courses at once: `CIC0094` counts for `FGA0071` and `FGA0073`.

The relation comes from UnB's open data portal (CC BY), from the last file that has the expressions, published on 2022-03-28. It is used exactly as published: never reversed, because only 22% of the pairs are valid in both directions, and never chained. The screen shows the date and asks the student to confirm on SIGAA. The courses of the Software Engineering degree are checked by hand first.

"Never chained" starts from what was taken: a course marked by hand counts as taken, and a course only counted as fulfilled gives nothing to another one. A record that does not say how a course was passed is not guessed (the AI's cautious reading of 2026-12-22, review pending).

**Owner's reason:** the student should never see a day at another campus without asking for it.

## Considered Options
- Adding the equivalent courses to the schedules by themselves (more schedules, and travel days nobody asked for).
- A list to consult, outside the schedules (simplest, and the least help to decide).
- Reading each course's page on SIGAA (the first choice of the owner; automatic access is blocked, and the open data come from the same system).
- Equivalences seen in classmates' transcripts (strong evidence, but it would collect data that today never leave the device).
- A list written by hand (one wrong pair enrols someone in the wrong course).

## Update on 2026-12-28

The public file now says, for each course checked on SIGAA (ADR 0036), when it was (`equivalencesCheckedAt`, optional). A suggestion shows that date when the course to be fulfilled, the X of "Y counts as X", was checked; a check of Y says nothing about X. The request to confirm on SIGAA stays only while some suggestion on the screen was not checked. The notices about prerequisites not published and unknown campus do not change.

**Owner's question, which started it:** whether the equivalence could be guaranteed, without the notice asking the student to check it.
