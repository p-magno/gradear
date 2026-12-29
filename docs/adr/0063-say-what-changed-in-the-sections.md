# 0063. Say what changed in the sections since the last visit

- **Date:** 2026-12-29
- **Status:** Accepted
- **Relates to:** ADR 0012, ADR 0016, ADR 0053, ADR 0058, ADR 0061, ADR 0062

The list of sections of 2027.1 changes between now and the enrollment. The site already recalculates everything when a new list is published, and says nothing about it. Who left with "Sem turma" does not know that a section opened. Who chose a schedule comes back to another one, because a section of theirs left the list, and "É esta" opens the best one left without a word.

## The owner's request

The site has to notice a new section of the student's courses, and also one of the saved schedule that left the list or changed its time, which harms the most and comes first. On the device only, with no account, no server and nothing new sent.

## Decision

Asked for by the owner. The details below are delegated by the owner, reversible.

**What the student sees**

- One card at the top of any screen, never on the first visit. First "Mudou na sua grade": the section, the time it had, and what it is now. Then "Abriu turma": the course, the section, the days, the hours and the campus.
- "Refazer as grades" opens the best schedules, which the search already made again. The section that left also leaves the pinned ones and the chosen schedule. A chosen schedule that is still whole stays chosen.
- A course that is not on the list yet has "Quero pegar" in the card. One that counts as it has "Ver e aceitar", which goes to the screen of ADR 0031 or 0062: nothing enters the search before the student accepts it.
- The card says the day of the list, that it is not in real time, and links to the public search of SIGAA. It does not say when the next list comes.

**What it follows**

- The courses of the list, the equivalents that may take their place, the schedules kept, favourited or chosen, the pinned sections, and the mandatory courses left in the degree that had no section.
- A new section counts at the accepted campuses (ADR 0058). The first sections of a course that had none are told wherever they are, with the campus.
- A course already passed is not told, nor is a final project or an internship.

**What stays on the device**

- `gradear.seen`: for each of those courses, the code, the name, the unit, the day of the list and the time of each section. No professors, rooms or seats. Another term, or another shape, starts over in silence.
- A course with something unread stays as it was, so the card comes back until "Entendi" or "Refazer as grades". All the others move on by themselves. After it is read, the same change is never told again.
- "Apagar o histórico deste navegador" erases it too, because the courses left come from the transcript.

**When it keeps quiet**

| Case | What the site does |
|---|---|
| A unit read for the first time | Nothing is told of a course when the last list had no other course of its unit, or when its unit is not known |
| A unit that left the list whole | Nothing is told, and what was seen is kept |
| A course with a new code | Never "abriu" nor "não está mais na lista". For a saved schedule, "o código parece ter mudado", when the old code left whole and the other has the same name, or counts as it, with the same section at the same time |
| An equivalence that is new in the data | Nothing is told: the section was already there |
| Another professor, room or number of seats | Nothing is told (ADR 0053 tells of the professor) |
| The site goes back to an older list | Nothing is told, and the newer list is still the last one seen |
| A section that was there without a time | Told as "já existia e agora entra nas grades" |
| No storage, or no room in it | Nothing is told |
| The tour | Nothing is told or written, since its courses are not the student's |

## Consequences and limits

- The format of the public file and the calculation of the schedules stay as they were.
- The public file has one day for all the units, the oldest one. When only some units are read again, the day stays and the list changes. That is why the card says "lida em … ou depois", and why the site also keeps what the previous list of the same day had: it is what tells a list that went back. The cost is that a section that opens and leaves between two lists of the same day is only told as gone when the day moves on.
- About one course in seven is not in the catalogue, so its unit is unknown. When such a course has its first section, or leaves whole, the card says nothing. The notices "Sem turma" still do.
- It speaks only of lists already published. A section that opens on SIGAA is news here after the next reading goes up.
- Safari erases what a site keeps after [seven days of use of the browser without a touch on the site](https://webkit.org/blog/10218/full-third-party-cookie-blocking-and-more/). Then the next visit is a first visit. A site added to the home screen counts only its own days of use, so it keeps the list. The kept weeks have the same limit.
- Another device, or another browser, is a first visit too.

## Considered Options

- **Send a notice out of the device** (push or e-mail): it would reach who does not come back, and it needs a server that knows what each student wants, against ADR 0012.
- **Put the day of each unit in the public file:** exact dates and fewer cases of silence. It changes the format of the data, and the cases that matter are already told without it.
- **Keep the whole list on the device:** nothing would depend on what the student follows, for some hundred kilobytes, and it would tell of courses that are not theirs.
- **Tell every change:** simpler, and each correction in the data would look like news of UnB.
- **Move the list on at every visit:** the notice would disappear before being read.
