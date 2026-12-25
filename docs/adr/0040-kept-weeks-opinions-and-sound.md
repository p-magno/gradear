# 0040. Kept weeks at hand, opinions where the choice is made, and sound

- **Date:** 2026-12-22
- **Status:** Accepted
- **Relates to:** ADR 0002, ADR 0010, ADR 0012, ADR 0033, ADR 0034 and ADR 0039

The owner used the site and asked where the weeks he kept were, why the deck showed one card instead of three, where the opinions on the professors were, how to choose professors by their rating, and for sounds, with a record to play with.

## Rules

Delegated by the owner on 2026-12-22, reversible.

- "N guardadas" is a button, on the deck and on the result. The kept weeks stay on the device, for the term they were kept in.
- On wide screens the next two weeks are whole cards, one on each side. On a phone only their edges show.
- The card and the result open what students say of each professor of the week, with the notice that AI rewrote the sentences. A professor with no review is said to have none.
- A rating never cuts anything: 56 of the 2,454 professors of 2027.1 have one. The student may ask, course by course, for the sections of professors rated 60, 70, 80 or 90% or more to come first. The score of a schedule is the same with and without it. The choice goes in the address (`n=`).
- Sound is on from the start, and one button turns it off; the choice stays on the device. The owner decided it on 2026-12-22: the sounds are short effects, with no music in the background. The browser itself plays nothing before the first click. The notes are made with the Web Audio API, with no file and no library. They only follow something the student did, and whatever they say is also on the screen.
- A groove sounds higher the more of its points were won, and longer the bigger its weight. The slider under the record does the same as the drag, and the record is brushed like a DJ's while it turns.
- "Tocar a grade" is a short tune of 6.7 seconds, because the owner asked for livelier sounds after hearing single notes: a chord for each day, a bass, a beat, and each class climbing the chord from the hour it starts. A free day has no melody and the whole chord off the beat, so that a week with many free days, the best kind, is not half silent. It can be paused, and does not spin the record when the system asks for less motion.
- On an iPhone in silent mode only "Tocar a grade" is heard, because the student asked for it; the short effects stay mute. The page asks Safari for it with `navigator.audioSession` while the music lasts and gives the phone its own rule back at the end. Asked for by the owner on 2026-12-24.

## Considered Options

- Filter by rating (it would take 98% of the professors out).
- A rating that changes the score by course (two weights for the same thing; "Professores bem avaliados" already does it for the whole schedule).
- Recorded sounds (files to download and licences to keep) or a sound library (a dependency for four short sounds).
- Sound off until the student turns it on (the first version, to avoid a surprise in a classroom).
