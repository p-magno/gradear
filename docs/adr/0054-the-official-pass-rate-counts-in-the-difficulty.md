# 0054. The official pass rate counts in the difficulty

- **Date:** 2026-12-24
- **Status:** Accepted
- **Relates to:** ADR 0003, ADR 0010. It changes the difficulty balance of ADR 0026 and Decision 5 A of ADR 0035, only in this criterion.

"Dificuldade equilibrada" only read the opinions of students, which reach 49 of the 3,366 courses of 2027.1. The official pass rate reaches 2,050 of them, 1,129 with at least 30 students, and was shown for information only.

## The owner's decision

A course is hard when its official pass rate is below 60%, with at least 30 students.

## Delegated by the owner, reversible

- **Only the official rate of the whole course.** The rate of a professor and a provisional one stay for information.
- **One of the two is enough.** A course is hard when the mean of the opinions is above 0.6 or when the pass rate is below 60%. It is the shortest rule to explain, and neither source hides what the other one says: 78% pass CIC0004, and its students still call it hard.
- **A rate of 60% or more says that the course is not hard**, unless the opinions disagree. An opinion of 0.6 or less already worked like this. Without it, a course with 95% passing would count the same as one nobody knows about.
- **The withdrawals stay out of the count**, of the share and of the 30 students. The list of 2022.1, the source of every other rate, does not bring them, so one cut for all needs the same count. Only FGA0092 has them: 44 of 138 is 32%, 44 of the 119 left is 37%, hard in both ways. The details of the section keep showing the 32% with the withdrawals, as the owner decided.
- **A rate without the number of students does not count**, since nothing says whether they were 30.
- **Nothing is rounded before comparing.** Exactly 60% is not hard, and 30 students are enough. On the screen, a rate that would round up to 60% keeps one decimal place: DAP0084, with 28 of 47, shows 59.6% and is hard.
- **The explanation says how many courses have no data**, because each of them counts half: "Nenhuma disciplina difícil (1 sem dados)".

The two limits are constants beside the others, in `src/criteria/criteria.ts`.

## What changes with the data of 2026-12-24

| Courses of 2027.1 | Before | After |
|---|---|---|
| Hard | 9 | 59 |
| Not hard | 40 | 1,074 |
| Without data, neutral | 3,317 | 2,233 |

The 9 of before are still hard: 4 of them by both sources and 5 only by the opinions. Of the 50 new ones, MAT0025 and ENE0039 had opinions that did not call them hard, and the other 48 had none.

The criterion starts in "Detalhe", the lightest row that counts, so a week moves 1 or 2 points: MAT0025 with FGA0168 goes from 88.5 to 87.0. In "Essencial" the same week goes from 81.9 to 72.1. A week of courses that most students pass goes up, because it was neutral before.

## Consequences

- Almost every rate is from one term, 2022.1, the first after remote teaching. A course may have changed since then.
- For FGA0092 the count is of enrollments, not of students: whoever repeated the course is there more than once.
- If more sources start to count the withdrawals, the screen and the criterion will differ in more courses. A course may then show less than 60% and not be hard.
- "De onde vêm as opiniões" says the rule, and which rates stay out of the score.

## Considered Options

- The pass rate alone when there is one: 5 courses that students call hard would stop being hard.
- The opinions alone when there are any: MAT0025, with 717 of 1,470 passing, would not be hard because of 31 answers.
- A mean of the two: it would need a weight between answers and students, and nobody could check it by looking at the screen.
- Only call a course hard by the rate, and never not hard: the criterion would only take points away, and a known course would count as unknown.
- Count the withdrawals as not passing: FGA0092 would be measured by another rule than the other 2,049.
