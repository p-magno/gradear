# 0003. Weighted score with gamified weight setting

- **Date:** 2026-12-12
- **Status:** Accepted

Each schedule's score is the weighted sum of its criterion values (0–100), always shown with the contribution of each criterion. Students set the weights through game-like steps: an archetype quiz to start, a priority tier list as the main screen, schedule duels ("this one or that one?") to refine, and an advanced mode where they spend points on criteria like the attributes of an RPG character. Criteria proposed and voted by students and an end-of-semester retrospective that adjusts the weights come in v2.

**Owner's reason:** the game format is meant to bring the student back every semester, and it keeps ordering, levels and point allocation available as different ways in. Pairwise comparison of criteria (AHP) needs 28 questions for 8 criteria, and showing only non-dominated schedules (Pareto front) produces huge lists with many criteria.

## Considered Options
- Rank order only, importance levels only, 100-point allocation only, AHP, Pareto front without weights.
