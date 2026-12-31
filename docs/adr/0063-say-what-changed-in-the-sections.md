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

- `gradear.seen`: for each of those courses, the code, the name, the unit, the day of the list and the time of each section, plus an optional `peers` map (delegated by the owner, reversible, still `version: 1`) that accumulates, only for sections that have one, the sorted unique course codes that already shared the same name or counted as it at the same time in any list seen while that section kept the same time. If a section changes its time or leaves the list, its stored `peers` are dropped. No professors, rooms or seats. Another term, or another shape, starts over in silence; an absent or malformed `peers` field is ignored without discarding the rest of the course.
- A course with something unread keeps its stored day, name, unit, sections and `before` so the card comes back until "Entendi" or "Refazer as grades", while still merging any new `peers` for sections whose time did not change (keeping already stored `peers` for the other sections). All the others move on by themselves, merging new `peers` with those already stored for sections that kept the same time. `peers` never triggers a notice about the peer course. After it is read, the same change is never told again.
- An optional `shown` list in the same course (still `version: 1`, see the update below): the ids of the new sections the card already showed, only while they are unread. Absent or malformed, it is ignored without discarding the rest of the course.
- "Apagar o histórico deste navegador" erases it too (including `peers` and `shown`), because the courses left come from the transcript.

**When it keeps quiet**

| Case | What the site does |
|---|---|
| A unit read for the first time | Nothing is told of a course when the last list had no other course of its unit, or when its unit is not known |
| A unit that left the list whole | Nothing is told, and what was seen is kept |
| A course with a new code | Never "abriu" nor "não está mais na lista". For a saved schedule, "o código parece ter mudado", when the old code left whole and the other has the same name, or counts as it, with the same section at the same time — provided that other code did not already exist alongside that section at that time in any list seen while the section kept the same time |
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
- When `gradear.seen` was written before `peers` existed and a course leaves before the device visits again, the site cannot tell whether another course with the same name or equivalence and the same section at the same time was already there, so it keeps the earlier "o código parece ter mudado" notice until the next list is stored.
- If an equivalence between two courses with different names is only added to the catalogue after the last list seen, `peers` could not record the other course before, so the notice may still say "o código parece ter mudado", as before.
- If the other course was already on the list without a time and gains the matching time on the same reading in which the old course leaves, the notice still says "o código parece ter mudado".
- Another device, or another browser, is a first visit too.

## Considered Options

- **Send a notice out of the device** (push or e-mail): it would reach who does not come back, and it needs a server that knows what each student wants, against ADR 0012.
- **Put the day of each unit in the public file:** exact dates and fewer cases of silence. It changes the format of the data, and the cases that matter are already told without it.
- **Keep the whole list on the device:** nothing would depend on what the student follows, for some hundred kilobytes, and it would tell of courses that are not theirs.
- **Tell every change:** simpler, and each correction in the data would look like news of UnB.
- **Move the list on at every visit:** the notice would disappear before being read.
- **Detect existing peer courses without changing `gradear.seen`** (recording peers in `followedCodes` and reading `seen[newCode]`): holding the new code in `unreadIn` drops the notice when the student also saved the new code and it leaves later; without holding it, comparing dates (`at`/`before`) fails when two lists share the same day or when another section of the new code changes while the old notice is still unread.
- **Bump `gradear.seen` to `version: 2` for `peers`:** would silently discard the stored lists of students who already visited the site, turning the next visit into a first visit.
- **Keep `peers` in a separate top-level map of `gradear.seen` (`version: 1`):** splits one course's state across two places that can drift apart when a course stays frozen in `unread` or is dropped on read.

## Update on 2026-12-31

The owner chose the sentence **"ABRIU TURMA!"** for the title "Abriu turma", in the spirit of "ACHOOU!" (ADR 0043). It comes in with the short movement the site already had, and a screen reader gets "Abriu turma!".

- Only the first visit that shows a new section celebrates it, and for as long as that visit lasts. The card still comes back until it is read, with the title "Abriu turma". A reload is another visit.
- A section that opens later is other news, and celebrates, even beside one that was already shown.
- A list kept before this update has no mark, so what is still unread there celebrates once.

Delegated by the owner, reversible:

- **No celebration beside "Mudou na sua grade".** What harms the student comes first. That visit still counts as the first one: if only the new section is left later, the title stays "Abriu turma".
- **Where the first time is kept:** the list `shown` inside each course of `gradear.seen`. It lives as long as the unread news of that course and leaves with it, so nothing has to be cleaned up. A key of its own could drift apart from the list, as was seen with `peers`; a new `version` would discard the lists already kept.

When there is no room to write the mark, the list seen stays as it was and the card may celebrate again on the next visit. The tour writes nothing.
