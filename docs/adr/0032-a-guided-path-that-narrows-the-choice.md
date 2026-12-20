# 0032. A guided path that narrows the choice

- **Date:** 2026-12-20
- **Status:** Accepted
- **Clarifies:** 0002 (only impossible constraints cut a schedule)

Gradear opens with a path of three questions: what the week cannot miss, what ruins it, and which of two times the student prefers, as many times as needed. A funnel shows how many schedules are left after each answer, and every option shows its number before it is picked.

The answers narrow the choice, they do not cut the schedules: the search still finds every possible one, the complete list stays one touch away, and any answer can be undone. ADR 0002 forbids hiding a feasible option behind a preference; here the student says the preference, sees its cost in schedules and can go back.

The third question is always the one that leaves the fewest schedules on average, so the path is short: with the owner's six courses, 336 schedules become one in five touches.

**Owner's reason:** among thirteen prototypes, he liked the "five minutes" one for its funnel and its quiz of priorities, and asked for a better third question, with the courses drawn on the week.

The archetype quiz and the duels of ADR 0003 leave the site: the path does the same job, and each answer still moves the priorities.

## Considered Options
- The list of schedules as the first screen (today's site; complete, but it starts with 336 options).
- Duels between two whole schedules (the first version of the third question; the cards were hard to tell apart).
- Filters beside the list (familiar, but nothing says what each one costs).
