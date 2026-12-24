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

## Update on 2026-12-21

The group messages are still read and rewritten by the local model. To help the owner review the pending sentences, a hosted model (Claude) now also reads short excerpts in which a local program replaced the names with markers and checked the result; the raw messages and the names are not sent to it. The owner approves, one by one or in groups per professor and course; when he asks, as he did later the same day, the model itself approves, rewords or discards the pending sentences, through the same checks. Questionnaire comments never go to it. An excerpt can still point to someone by its context, so the privacy page tells the reader about this step.

## Update on 2026-12-22

AvaliaUnB is one more source, shown with its name, link and count (ADR 0047).
