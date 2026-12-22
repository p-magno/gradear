# 0041. Warn about prerequisites, and cut nothing

- **Date:** 2026-12-22
- **Status:** Accepted
- **Relates to:** ADR 0002, ADR 0031

The student could choose a course without its prerequisites and the site said nothing. ADR 0002 lists an unmet prerequisite among what makes a schedule impossible, but the search never applied it: `canTake` exists in the engine and no screen uses it.

## Decision

Delegated by the owner, reversible. The owner asked for a way to solve it.

- Under each chosen course, the screen names the missing prerequisites, by the alternative closest to being met.
- Before the student tells what was passed, it shows what the course asks for, with a link to mark it.
- A prerequisite passed under another code counts: an equivalent of the catalogue, or a course of the same name (`FGA0172` became `FGA0313`).
- When the list was not published, it says so. Unknown is never shown as "none".
- No schedule is cut and no course is blocked.

**Why only a warning:** the open data are from 2022 and miss 453 of the 3,098 courses offered in 2027.1 (the 16 of Gama were then read on SIGAA, `gradear-dados` ADR 0029), and a course being taken now still counts as missing. A cut would hide schedules that the student may enroll in.

## Considered Options

- Cut the schedules, as ADR 0002 says: safe only with a complete and recent list. Still open for the owner.
- Block the choice until the student confirms on SIGAA, as the equivalents do.
- Say nothing.
