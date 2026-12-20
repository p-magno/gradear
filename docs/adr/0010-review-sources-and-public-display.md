# 0010. Review sources and how they are shown

- **Date:** 2026-12-12
- **Status:** Accepted

Professor and course evaluations come from three sources, each shown separately with its number of reviews, plus a summary weighted by those numbers: UnDb (through its API, few requests), the student evaluation spreadsheet (its public CSV export, weekly, with dated copies), and the FCTE/FGA student groups, whose messages a local language model turns into themes about professors and courses. Theme sentences are rewritten by the model keeping their meaning; authors are never identified, and the site takes responsibility for the rewritten text. Doubtful themes and doubtful name matches go to the owner's review. A filter removes accusations of crimes and remarks about private life before publishing. The footer has a contact e-mail and a privacy policy, and professors have a channel to correct data.

**Owner's reason:** the evaluations concern the teaching of public servants; rewriting the sentences obscures who wrote them enough, and a local model keeps the messages at home. UnDb's maintainer and the spreadsheet's organisers allowed the use of their data; UnDb's maintainer could not export the database, so the API is used.

## Considered Options
- Showing a theme only when at least 3 different students mention it (rejected).
- No correction channel for professors (first choice, replaced by a channel).
- A free hosted model (rejected: its terms allow human review of the content).

## Update on 2026-12-20

UnDb and the sheet are on the public site, each with its own line and count. Neither source says who answered, so the same student may be in both, and the summary used by the score counts both answers. The build refuses a mean of fewer than three answers.
