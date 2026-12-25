# 0026. Criteria thresholds and tier weights

- **Date:** 2026-12-19
- **Status:** Accepted
- **Relates to:** ADR 0003, ADR 0010
- **Changed by:** ADR 0054 (difficulty balance)

Each criterion gives a value from 0 to 1. The limits below are first values, kept as named constants in `src/criteria/criteria.ts`:

| Criterion | Value |
| --- | --- |
| Free lunch | share of class days with 60 free minutes between 11:30 and 14:00 |
| Free days | free weekdays from Monday to Friday, full at 3 |
| No weekend | 1 without a Saturday class, 0 with one |
| Few gaps | waiting time in the week, from 0 h (1) to 10 h (0); the 10-minute breaks do not count |
| Compact days | 1 minus the share of days with a single course |
| Short runs | full up to 4 classes in a row, 0 from 8 on |
| Preferred shift | share of classes in the shift; evening starts at 18:00 |
| Professor rating | mean of the professors, then of the sections |
| Difficulty balance | share of courses up to 0.6 of difficulty and, since ADR 0054, with an official pass rate of 60% or more |
| Unlocks | share of the locked courses whose missing prerequisites are all in the schedule |
| Seats left | mean free share of the sections |
| Slots to avoid | share of the marked slots left free |

Missing data is neutral, never negative: each professor, course or section without it counts 0.5 in the mean. The tiers of the priority list weigh 8, 4, 2, 1 and 0: each one is worth twice the next. Points on the character sheet are used as weights directly.

**Owner's reason:** delegated by the owner on 2026-12-19, reversible: changing a limit is changing one constant. The criteria start from the ones in his Python prototype (late return, isolated classes, gaps, free days).

## Considered Options
- Letting the student set each limit (more control, but a form with a dozen numbers before seeing the first schedule).
- Linear tiers 4, 3, 2, 1, 0 (the top priority could lose to two middle ones too easily).
