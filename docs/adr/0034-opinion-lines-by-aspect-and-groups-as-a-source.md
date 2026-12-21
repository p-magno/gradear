# 0034. Opinion lines by aspect, and the groups as a numeric source

- **Date:** 2026-12-21
- **Status:** Accepted
- **Relates to:** ADR 0010, ADR 0016, ADR 0028, ADR 0033; ADR 0021 of `gradear-dados`

`gradear-dados` now writes one short sentence for each aspect of a professor and side (`aspect`, `stance`, `latest`, `count`).

## The owner's decisions

**His reason:** keep valid observations, such as how hard it is to get SS and how long the classes last, as part of the professor's evaluation.

1. The sentences are shown inside the professor's evaluation, grouped by aspect, next to what the sources count of the same matter.
2. People who disagree on an aspect are shown together, one sentence for each side, each with how many back it. The spreadsheet and the groups may each have their own. `lines.json` does not say the source of a sentence, so the screen joins them by aspect and side and shows each with its count.
3. Each sentence shows the month of its newest support, and nothing is hidden by age.
4. The WhatsApp groups are the third numeric source of ADR 0010 (`data/reviews/groups.json`, `source: "groups"`), labelled "Grupos de WhatsApp". Each person counts as one review in the weighted mean, as in the other sources.

## Details

Delegated by the owner, reversible.

- Aspects and labels, in this order: `teaching` Didática, `grading` Avaliação e menção, `schedule` Duração e horário, `attendance` Presença, `workload` Carga de trabalho, `material` Material e provas antigas, `tutor` Monitoria, `conduct` Conduta, `recommendation` Recomendação, `general` Geral. `general` only labels old data.
- An unknown or missing aspect is `general`, an unknown side is `neutral`, and a conduct sentence is always `conduct`.
- Within an aspect the larger count comes first; on a tie, positive, negative, neutral.
- The counts of the routine of the course moved from under each source to their aspect. The source is named only when two count the same one.
- The teaching rating and the share who recommend are repeated beside their aspect only when it has a sentence.
- `count` is shown as "pessoas": one answer or one sender is one person.
- `groups.json` is optional, unlike the other two files, and follows `GRADEAR_PUBLISH_REVIEWS`. The mean of fewer than three is refused, as in the others.
- The privacy page names the groups and the sentences.

## A count for each number of the groups

Delegated by the owner, reversible.

- A row of `groups.json` carries `counts`, the people behind `teaching`, `recommend` and `difficulty`; its `count` is the biggest of the three.
- Each number is published only with three people behind it, the floor the other sources already have.
- A source rates a professor with what it tells: the mean of `teaching` and `recommend`, each weighed by its own people, counting in the summary as the larger of those two counts. A row with one of them counts too. UnDb and the sheet come out as before.
- Course difficulty is weighed by `counts.difficulty`, or by `count` without it.
- The line of a source shows the rating it has, one or both.
- The line of the groups says the people behind each number, marks "poucas" (fewer than five) number by number, names the difficulty with its people, and looks uncertain only when nothing it tells has five.
- A row with only the routine of the course (`count` 0) is kept for its traits and has no rating line. The groups may send `oldExams`, shown as for the sheet.

