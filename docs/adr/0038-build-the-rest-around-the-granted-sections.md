# 0038. Build the rest of the schedule around the granted sections

- **Date:** 2026-12-22
- **Status:** Accepted
- **Relates to:** ADR 0002, ADR 0005, `gradear-dados` ADR 0020

The 2027.1 enrollment has three moments: the first request (24/02 to 01/03, result on 03/03), the second round (05/03 to 08/03, result on 10/03) and the extraordinary enrollment (10/03 to 15/03). The site showed the seats read in December, which say nothing about any of them.

## The owner's decision

Gradear helps people build schedules; it is not a seat monitor. In the first request the seats are not shown. In the second round and in the extraordinary enrollment the schedule is built with the seats still open, around the sections the student was granted.

**Owner's reason:** the student keeps building the schedule from what was granted, on each day of the enrollment.

## Rules

Delegated by the owner, reversible.

- The build drops the seats of every offering file read before the day of the first result (`SEATS_FROM` in `scripts/merge-offerings.mts`). From that day on they come with the date they were read. A term without a date there shows no seats.
- With known seats, a full section leaves the search. When every section of a course is full, they stay and the screen says it.
- "Saiu o resultado?", on the chosen schedule, marks the granted sections. They become pinned and their courses required, and the search runs again. It uses the pins of ADR 0005, so nothing new goes in the address.
- A full section of the open schedule stays in sight, because the granted one may be the last seat.
- "Vagas sobrando" does not count while no section has known seats.

## Considered Options

- Refresh the seats twice a day during the whole enrollment.
- Take the seats out of the site for good.

## Update on 2026-12-31

The owner chose the sentence **"PEGOU TUDO!"** for when every section of the schedule was granted, in the spirit of "ACHOOU!" (ADR 0043). A screen reader gets "Pegou tudo!".

- It comes at the moment the student marks the last section that was missing, and leaves when one is unmarked.
- Who opens the screen with everything already marked does not see it, nor does a schedule without sections.
- The mark stays under the finger: the focus does not move, and "Montar o resto da grade" stays as it was.
