# 0053. Choosing the professors

- **Date:** 2026-12-24
- **Status:** Accepted
- **Relates to:** ADR 0002, ADR 0005, ADR 0012, ADR 0040, ADR 0043. It replaces the choice by rating for each course of ADR 0040.

The student could pin a section, or ask for the sections of well rated professors first, course by course. There was no way to say a name. In the offering of 2027.1, 1,085 courses with a timetable have two professors or more, and only 98 professors have a rating.

## The owner's request

An optional step of the main flow to choose the professors, like the times to avoid in the week: a tool to set the priorities before deciding.

## Decision

An optional step between "Quero pegar" and "Achar a grade", left with one touch. For each course, each professor has three states: **quero**, **tanto faz** and **evitar**.

- **Avoiding does not cut.** A schedule with someone avoided goes after all the others, with a notice. One avoided professor is enough, even in a section shared with someone wanted. The score does not change: ADR 0002 keeps the cuts for what is impossible.
- **Everyone avoided.** The step says that the schedules with that course go last, and the site forbids nothing.
- **A section without a professor** counts as "tanto faz". When the university names someone, the next update of the offering applies the choice already made.
- **The rating becomes a shortcut** inside the step: it marks **quero** for who has a high rating.
- **Plan B** offers someone avoided only when there is no other section.

- **The link carries everything**, also who was avoided. The recommendation was the opposite: to keep both lists on the device, because whoever receives the link sees who the student avoids. The owner chose, twice, to send it all. The friend, or the student on another device, opens the same schedules in the same order.

Delegated by the owner, reversible:

- One line, which stops nobody, says that the link carries these choices. There is no share button, as the link is the address of the page: the line is in the step and under the buttons that take the schedule away, only for who chose someone.
- When a section of the schedule in "Grade escolhida" was seen there without a professor and a later offering names one, the screen says who it is, until the student reads it. Which sections were waiting stays on the device (`gradear.unnamed`), and the names always come from the offering.
- The shortcut has one threshold, 80%, instead of four. In the offering of 2027.1, 60%, 70% and 80% mark someone in 67, 64 and 63 courses.
- An address with the old choice by rating (`n=`) still opens, and that piece is ignored.
- The path keeps its four stops (ADR 0043): the step belongs to "Quero pegar".

## Consequences

- With an optional course, the schedules without it come before the ones with someone avoided in it. The screen shows the 20 best, so with many schedules without the course, none with it may be seen.
- Taking a course off the list forgets the choices about its professors, so that the link does not carry names the student no longer sees.
- When the search runs out of time, it orders only what it saw, and the screen already says that there may be more. An optional course where everyone is avoided is the worst case, because its sections are tried before leaving it out.
- The choice is by course: avoiding a professor in one says nothing about the others.
- The names are written in the address (`o=`), after the "#": the browser does not send them to any server, and they stay in the history and wherever the link is pasted.

## Considered Options

- Avoiding cuts the sections: simple to explain, and it may leave no schedule at all without saying why.
- Avoiding only costs points: a schedule with someone avoided could still be the first.
- Forbid avoiding the last professor, or suggest dropping the course: the site would decide for the student.
- Treat "docente a definir" as a person with the three states: a choice about nobody.
- Keep the choices on the device, or send only who is wanted: nobody sees who was avoided, and the same link orders the schedules differently for each one.
- Keep the choice by rating apart: two places for the same thing.
