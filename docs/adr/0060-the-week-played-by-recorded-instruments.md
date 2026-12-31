# 0060. The week played by recorded instruments, one band for each area

- **Date:** 2026-12-28
- **Status:** Accepted
- **Credit limit since 2026-12-31:** [ADR 0067](0067-the-credit-limit-of-the-curriculum.md)
- **Amends:** 0040 (the sounds had no file; "Tocar a grade" was a tune of 6.7 seconds made by the browser)
- **Specification:** `specs/007-music-of-the-week`

## Context

"Tocar a grade" had the same drum, bass and chords for everybody, and only the hours of the classes changed the melody. Of 4,733 schedules of six courses, only 853 sounded different. The owner wants friends to recognise a schedule by ear, and each area of the university to sound like itself. After a prototype with eight areas he asked for more difference between them.

## Options

1. **No library; an instrument, a rhythm and an arrangement for each area, all at the same speed.**
2. **No library; a whole style for each area** (samba, electronic), each at its own speed. The biggest difference, but two degrees could not be played together.
3. **No library; only the instrument changes.** The simplest, and too alike.
4. **Tone.js.** Echo and effects ready, for about 77 KB more before the first note, and one more dependency.
5. **A smaller library** (howler, about 8 KB, or smplr, about 46 KB). The code needed is short.
6. **Leave the sound as it is.**

## Decision

The owner chose option 1 on 2026-12-28. He had already decided, on 2026-12-24, that everything is recorded, that the music lasts 15 seconds, that it comes from the courses, the hours and the sections and closes with a signature, and that each schedule keeps the version of the rule.

- **A melody for each course**: five notes, the same in every schedule. The section adds an ornament and an ending. The class starts the melody at its hour.
- **A band for each area**, ten of them, chosen by the area with most hours of class. All the 77 units of the 2027.1 offering have one. The offering is not in this repository, so the test keeps a written list of them, and the build, which reads the real offering, warns about a unit that is not placed; until then it plays the band of Humanities.
- **Two seconds for each day** in every area, and three for the signature, whose eight notes come from the courses and sections together.
- **Only the recordings of that schedule are downloaded**, on the first touch, and stay on the device for the next time.
- **The rule has a number.** Rule 1 is not written anywhere: an address or a kept week without a number is of rule 1. A test freezes its notes. Another music needs rule 2, and only then does the address carry the number.

Details that the agent chose, reversible: the instruments and arrangements, the ten areas (the prototype had eight), the 64 kbps, and the sentence on the screen that names the band.

The short effects of ADR 0040 do not change. The rule for an iPhone in silent mode does not either: only "Tocar a grade" is heard.

## The recordings

65 files from the Versilian Community Sample Library and VSCO 2 Community Edition, both CC0 1.0. The commit and the path of each one are in `public/sounds/CREDITS.md`, and the text of the licence in `public/sounds/LICENSE.txt`.

## What was measured

Ten real schedules of 2027.1, one for each area, rendered by the code of the site. **Nobody has listened yet**: these numbers say that the sounds differ, not that an ear finds them different or beautiful.

| Area | Download | Brightness | Attacks per second | Notes at once |
| --- | --- | --- | --- | --- |
| Exact sciences and computing | 33 KB | 5,330 Hz | 8.4 | 3.6 |
| Engineering | 34 KB | 1,340 Hz | 6.9 | 2.4 |
| Health | 57 KB | 1,141 Hz | 5.3 | 9.4 |
| Life, earth and field | 37 KB | 3,110 Hz | 8.1 | 2.3 |
| Humanities | 85 KB | 696 Hz | 4.0 | 9.2 |
| Education and psychology | 21 KB | 3,687 Hz | 6.0 | 2.0 |
| Law, management and politics | 74 KB | 830 Hz | 5.3 | 5.6 |
| Letters, communication and information | 55 KB | 4,675 Hz | 6.1 | 3.3 |
| Arts and music | 53 KB | 3,814 Hz | 6.3 | 2.8 |
| Architecture and design | 32 KB | 1,771 Hz | 5.8 | 1.5 |

Brightness is the centre of the spectrum; notes at once is the mean of the notes held together, without the echo.

- **Difference between two areas** (0 is the same; median of the 45 pairs): in the spectrum 0.45, against 0.01 of the sound of today and 0.12 of the prototype; in the rhythm 0.65, against 0.02 and 0.68. So the gain over the prototype is in the instruments, not in the rhythm.
- **Closest pairs**: exact sciences and education in the rhythm (0.16), and law and design in the spectrum (0.07). They are the first to listen to.
- **Loudness**: the ten are between -18.9 and -17.2 LUFS. In 50 other schedules, drawn from the offering, between -20.2 and -15.7, and the highest peak was -1.4 dB. The fullest weeks that fit in the 32 credits of the site, 10 to 16 courses, reached +0.4 dB, so a ceiling bends only what passes -2.5 dBFS and keeps the samples under -1.2. The ten schedules above do not reach it and sound the same with it. It is about 12 dB louder than the sound of today.

## Consequences

- The first play waits for a download, and the screen says so. Without connection, or after 20 seconds without an answer, the week goes by in silence, with a message. When the browser does not let the page play, the week does not go by, and the screen asks for another touch.
- Two areas of the same schedule are not heard: a mixed schedule plays the band of the area with most hours.
- Different schedules may still share a signature, as eight notes out of ten do not number every schedule. The link, and not the sound, carries the schedule.
