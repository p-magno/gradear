# 0061. Say what clashes, and let more than one course go

- **Date:** 2026-12-29
- **Status:** Accepted
- **Credit limit since 2026-12-31:** [ADR 0067](0067-the-credit-limit-of-the-curriculum.md)
- **Relates to:** ADR 0002, ADR 0004, ADR 0032

When no schedule exists, the site looked for one required course that, made optional, let schedules appear. With LIP0101, LIP0133 and LIP0135 required, each has one section and the three are on Monday and Wednesday from 16:00 to 17:50. Two of them must go, so no single course solves it. The screen then said only that nothing fit, without the reason, and the guided path stopped at a grey button.

## Decision

Delegated by the owner, reversible.

- **At zero, the planner looks for the smallest sets of required courses to let go,** and shows the sets of that size. It tries one course, then two, and so on. It only does so when the search saw everything and found nothing.
- **The screen names the courses that clash, with the day and the hour.** Two courses clash when no section of one goes with any section of the other, by the hour or by the trip between campuses (ADR 0002). Courses that all clash at the same time are told once.
- **One button for each choice.** A touch makes the other courses "Se couber" and the search runs again. They stay on the list, so nothing is lost and the student may go back. The button says "Ficar com" when naming what stays is shorter than naming what goes. When a course goes in every choice shown, each button names the ones that go, so that no course becomes optional in silence.
- **At most six buttons.** They are the first six found in the order of the list, with more schedules first, and only their schedules are counted. A line says when there are others, or that there may be when the time ended.
- **Each reason is said only when it was proved.** Too many credits is told apart from a clash: the same courses, with no class time, still do not fit. When no pair clashes alone and the credits are fine, the screen says that the set does not fit together. The limit of credits is blamed only when the credits are too many.
- **The guided path shows the same way out** in place of the title, the grey button and "Ver melhores grades".
- **The way out shares the 2.5 seconds of the search.** What was not proved in time is left out, and the screen says that the time ended. A choice that was found but not counted says "pelo menos 1 grade".

The calculation of the schedules, the limit of 32 credits and the format of the data stay as they were.

## Limits of this approach

- **It knows the sections of the public file.** A section opened or moved on SIGAA after that is not there.
- **The six choices follow the order of the list,** so with more than six the first course may go in all of them. The student makes another choice by hand.
- **Only the smallest sets appear.** A student may prefer to let three light courses go instead of two, and does it by hand on the list.
- **Pinned sections, blocked hours and the campus count as they are.** With pinned sections, the button that frees them comes first.
- **A clash among three or more courses is not explained,** only stated.
- **The limit of 32 credits is a choice of Gradear,** and the text says so.

## Considered Options

- **Only name the clash:** the student would still have to find which courses to let go.
- **Let the courses go without asking:** a course the student marked as required would leave the week in silence.
- **Always offer sets of up to two:** three separate clashes would stop at zero again.
- **Take the courses out of the list:** the student would lose the choice, and an optional course may still enter a week.
