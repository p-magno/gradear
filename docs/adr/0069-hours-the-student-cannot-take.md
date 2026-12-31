# 0069. Hours the student cannot take

- **Date:** 2026-12-31
- **Status:** Accepted
- **Amends:** ADR 0002 (what the student declares impossible counts as impossible)
- **Relates to:** ADR 0005, ADR 0012, ADR 0030, ADR 0058, ADR 0061 and ADR 0068

## Context

A free hour of the week could be marked as one to avoid, and that only lowers the score. Someone who works in the morning still received schedules with class in the morning, lower in the list. An hour with a class could not be marked.

## The owner's decision

He chose from a clickable drawing on 2026-12-31:

- Marking an hour has two strengths. "Evitar" is the mark that already existed, and only lowers the score. "Não posso" takes the sections with class at that hour out of the search.
- ADR 0002 stays, with one more case: what the student declares impossible counts as impossible. A preference still only lowers the score.
- A chalk arrow on the calendar says "não pode nesse horário? toque nele" until the first use.

## Details

Delegated by the owner, reversible.

**Where the sections leave.** Before the schedules are built, at the point where the filter of campus acts, for the equivalents as well (`src/planner/blocked.ts`). A section leaves when any of its classes is at a marked hour. The hours come before the filter of seats: a course whose only section left is full keeps it, with the notice it already had.

**The mark is for the hour, not for the class.** A class of two hours can have one of them marked. An hour has one mark only, and choosing the other replaces it.

**Where to choose.**

1. **A bar right below the calendar**, with the day, the hour, the class that is there and the buttons "Evitar", "Não posso" and "Limpar". Chosen: two strengths need two buttons, and the panel of the class stays as it was.
2. Each touch goes to the next mark: free, "Evitar", "Não posso". One touch too many takes sections out without the student asking for it.
3. A menu over the hour. On a phone it covers the week it is about.

**Where the mark is kept.** On the device only, in `gradear.blocked`: six numbers, one for each day. It is not in the address, so who receives a link does not see it, and who opens the link of someone else keeps their own marks. It is not tied to the term. A value that is damaged is ignored, and without storage the mark lasts until the page reloads. "Evitar" stays in the address, read as before, and never becomes "Não posso" by itself.

If a link says "Evitar" for an hour marked "Não posso" on this device, "Não posso" is what shows and counts. The address only changes when the student changes that hour.

**What the student already chose does not vanish.**

- A pinned section stays in the search, with a notice and a button to unpin it.
- A kept week stays, with the hours in conflict.
- The schedule on screen, chosen or from a link, stays open. The notice says the hours, and a button shows another schedule that fits. With none, the hours to free take the place of the button.

**How many left.** The count has only the sections of the courses in the list and of the equivalents accepted, and only the ones that leave because of the mark. A section of another campus was already out.

**What to free.** When no schedule is left, the screen says which required course is without a section and gives the hours to free, each with the number of schedules it brings back (`src/app/planner/way-out.tsx`). If one section needs more than one hour, the option has all of them. There are six options at most, the ones with fewer hours first, and none is there without a schedule behind it. If the time ends first, the screen says that there may be others.

## Search time

The median of 20 searches after 5 to warm up, in three rounds that alternate the code before and after, on the same computer. The courses are invented: 8 required with 7 sections each.

| Case | Before | After |
| --- | --- | --- |
| No hour marked, 22,593 schedules | 241 ms | 246 ms |
| Two hours marked, 1,925 schedules | | 45 ms |
| Every morning and afternoon marked: none fits, six options to free | | 52 ms |

Without a mark the difference is within the variation between rounds (182 to 263 ms). The mark makes the search shorter, as there are fewer sections to combine.

## Consequences

- An hour marked by mistake hides schedules. That is why the count, the marked hours and "Liberar" stay below the calendar.
- Another device does not have the marks.
- The marks go on to the next term, when the hours of the student may be others.
- Below about 370 px of width the chalk arrow does not show: the phrase does not fit. The text below the calendar says the same.
