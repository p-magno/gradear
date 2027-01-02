# 0002. Only impossible constraints cut a schedule

- **Date:** 2026-12-12
- **Status:** Accepted
- **Amended by:** ADR 0069 (an hour the student declares impossible counts as impossible)

A schedule is discarded only when it is impossible: a time clash, classes on the Gama and Darcy Ribeiro campuses the same day without time to travel between them, credits outside the allowed range, an unmet prerequisite, or a course already passed. Everything else (lunch break, free days, no weekend classes, gaps between classes, professor ratings, difficulty) only lowers the score.

**Owner's reason:** a preference such as a free lunch hour is not a reason to hide a schedule; the student should see every feasible option and weigh the trade-offs, and only what truly cannot happen should disappear.

## Considered Options
- Treating lunch break, weekends and chosen free days as eliminating filters (rejected: hides options the student might accept).
