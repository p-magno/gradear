# 0068. A tone arm on the record, and chalk arrows that point to it

- **Date:** 2026-12-31
- **Status:** Accepted
- **Amends:** 0033 (the record gets an arm, and the site points to it; it stays a complement to the calendar), 0040 (the needle of the grooves)
- **Relates to:** ADR 0012, ADR 0042 and ADR 0060

## Context

"Tocar a grade" plays the week, but few would find it. The chosen schedule opens on the week, nothing there says that the record makes a sound, and on a phone the button came after the list of criteria. The first idea was to open the screen on the record itself.

## The owner's decision

He approved a clickable drawing on 2026-12-31:

- The screen keeps opening on the week. That is why the pull request 226 and the issue 225 ("open directly on the record") were closed on the same day without a merge.
- On the week, a chalk arrow points to "Disco" and says "ouça a sua grade".
- On a computer the record has an arm at its corner. A click on it does the same as "Tocar a grade": it leaves its rest, lands on the record and goes in a little each day. A second arrow says "toque no braço e ouça".
- On a phone the arm is smaller and only follows the music. It is not a button, and there is no second arrow.
- "Tocar a grade" comes right below the record on both.
- Each arrow goes away for good once the student uses what it points to. That is kept on the device only. Two arrows are never on the screen together.
- The arm takes the place of the pin at the top, so that there is one needle. The criterion that sounds is the one that goes by the needle the student sees.
- The chalk is in the accent pink. The record of "Semana", in the menu, has the arm too, without the second arrow.

## Details

Delegated by the owner, reversible.

**The week as a wave.** It comes up whole to right below the button, on both sizes. On a phone the day that plays was off the screen while the music lasted. The other ways were to leave it at the end of the panel, or to add a thin line of days and show them twice. In the narrow column the days have three letters, and the hours take two lines.

**The tip of the second arrow** is right above the round part of the arm, at any width. In the drawing it was aligned to the column, and pointed about 97 px to the right of the arm.

**The first arrow** points to the middle of the tab "Disco"; in the drawing it was about 12 px to the right. On a phone where the button of the kept weeks takes the first line, the tabs start from the right of the second one, as on the left the phrase would leave the window.

**The needle.** What counts is the angle of the tip, seen from the centre of the record, on the day it is at. The spin of the music counts as well, so a record paused half way still sounds the criterion that goes by the arm.

**A record turned by hand while the arm rests.** At rest the tip is outside the record.

1. **The arm lands on the edge, where the first day is, and stays there until a week ends or another schedule comes.** Chosen: the needle is where the sound is, and it costs one flag.
2. The arm goes back when the hand leaves. The slider and the keyboard have no such moment.
3. The grooves sound by the angle of the resting arm. The student would hear a needle that touches nothing.

**The arm as a button.** Its name is "Braço do disco: tocar", "pausar" or "continuar", so that it is not mistaken for the button below. The area of the touch is 48 px wide and turns with the arm. At rest it is behind the record, which keeps the touch and the drag on every groove; over the record it takes only what is on the arm.

**The chalk.** The drawing uses the font Caveat, and the site does not load it.

1. **The two phrases as outlines in the code** (`src/app/chalk/phrases.ts`). Chosen: about 4 KB compressed for both, equal to the drawing, and no file to wait for.
2. The font, cut to the letters of the phrases: one more file and one more family for two sentences.
3. The pixel font of the calendar: it is the voice of the calendar (ADR 0044), and not the drawing the owner approved.

**What was used** is one key for each arrow, `gradear.hint.<name>`. When the storage refuses, the arrow goes away until the page reloads.

**During the tour** (ADR 0042) no arrow shows, as nothing else speaks over it.

## The arrow in other places

`ChalkArrow` (`src/app/chalk/arrow.tsx`) receives from outside the phrase, the element it points to and the name of the hint. It goes right above the element, pointing down, or right below it, pointing up. Whoever handles the touch on that element calls `markUsed` with the same name (`src/app/chalk/hints.ts`).

One at a time is a rule of the piece, and not of each screen. All the arrows of the site wait in one line, and the first one not used shows. An arrow in a hidden panel, or hidden on a phone, is not in the line.

A new phrase is a new outline:

1. Download Caveat Bold from Google Fonts, to a folder outside the repository.
2. Run `scripts/chalk-phrase.py` with the font and the phrase. The first lines of the file say how.
3. Add what it prints to `src/app/chalk/phrases.ts`, with the phrase in a comment.

The licence of the font, SIL Open Font License 1.1, does not cover the drawings made with it.

## Consequences

- The site says one more thing on the way to SIGAA, for as long as the student does not touch it.
- The phrase is always to the left of the arrow. An element too close to the left edge needs another drawing.
- An arrow scrolled out of sight still holds its place in the line.
- Chalk over the window: 6.40 in the light theme and 9.77 in the dark one.
- The needle is an accent pink over the black of the record: 2.91 in the light theme and 10.99 in the dark one. In the light theme the white rod is what stands out, and the day is also written below.
