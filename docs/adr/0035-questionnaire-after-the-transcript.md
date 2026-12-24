# 0035. Questionnaire after the transcript

- **Date:** 2026-12-21
- **Status:** Accepted
- **Relates to:** ADR 0009, ADR 0010, ADR 0012, ADR 0016, ADR 0028, ADR 0034
- **Changed by:** ADR 0046 (item 4 on the IP address, and Decision 3 A on the cap) and gradear-dados ADR 0042 (Decision 2 A: a sentence that other answers also tell stays)

## The owner's decisions

1. **Invitation (Q5 A).** Once the device reads the transcript, invite the student once with a list of courses passed or failed in the last two years where the professor and course together have fewer than three reviews. At the end of each term, invite them again for newly completed courses. Remember "Agora não" and "Não perguntar de novo" on the device.
   **His reason:** ask for reviews where professors have none.

2. **Transport (Q6 A).** A Next.js route handler on Vercel writes one JSON file per response to an inbox in private `gradear-dados`. Vercel holds a fine-grained token as a secret with content write access only to that repository. The weekly run on the Mac imports the files into SQLite and deletes them.
   **His reason:** reuse the path in ADR 0016 without adding a server or service.

3. **Abuse prevention (Q12).** Allow one response per professor and course on each device, only for courses on the transcript opened there. Include a hidden field for bots, size limits and an hourly cap on the route. The owner approves every comment. Numbers must pass a burst filter. The local page lets the owner discard all responses for a professor at once.
   **His reason:** limit abuse of anonymous submissions.

4. **Privacy (Q13).** Keep the professor, course, term, answers and comment. Never keep the student's name, registration number, IP address or transcript. Delete the inbox file after import. The local model rewrites comments by aspect through the opinion workflow (ADR 0016 and gradear-dados ADR 0021), subject to owner approval. Give the student a deletion code after submission and add a section to the privacy page.
   **His reason:** keep responses anonymous while allowing students to request deletion.

5. **Release (Q14).** Include the questionnaire in v1.2 before registration for 2027.1.
   **His reason:** no separate rationale was recorded for the deadline.

6. **Optional results (Q9 B, Q20, Q21).** A separate unchecked box offers to send each course result on the transcript. It lists exactly what goes with it (professor, course, term, status and grade, never student name or registration number). Students can complete the questionnaire without opting in. Show "provisório · N alunos" per professor and course only when N is at least five and at least 20% of the seats that professor usually offers for the course, based on offering data. Pass rate per section from student data is provisional and labelled so; official numbers replace it (owner, 2026-12-21).
   **His reason:** only official figures obtained through the LAI qualify as definitive.

7. **Questions (Q19, Q22, final list of December 21).** Keep one configuration list. Ask about teaching (1–5), recommendation (yes/no), ease of passing and of earning SS (each easy/medium/hard), whether exams cover what was taught (yes/partly/no), when classes end (on time/early/late), attendance checks (yes/sometimes/no), weekly study outside class (up to two hours/two to five/over five), whether materials and past exams suffice (yes/no) and tutoring (yes/no). Only the optional comment accepts conduct reports, as accounts of what happened. Passing, SS and study hours inform difficulty. Exam alignment becomes a new trait. Class end times go under "Duração e horário" without affecting the score.
   **His reason:** students should be able to tap through the questions in under a minute.

8. **Review source (Q10/Q3 B).** Publish closed answers as numbers under a separately labelled `questionnaire` source in `data/reviews/`. Use the reviews schema with `counts` for each number as in `groups.json` (gradear-dados #69 and gradear #150).
   **His reason:** treat these numbers like those from the other review sources.

9. **Presentation.** Keep the current design (ADR 0033 and `docs/DESIGN-SYSTEM.md`), Brazilian Portuguese for the interface and English for code (ADR 0014).
   **His reason:** follow the existing design and language decisions.

10. **Publication.** Apply `GRADEAR_PUBLISH_REVIEWS` to everything evaluating professors (ADR 0028), use environment variables for feature flags (level 1) and require three people per published review number (ADR 0034). The labelled provisional pass rate is the owner's explicit exception to the official data rule.
    **His reason:** preserve the existing publication rules and distinguish student estimates from official figures.

## Inbox decisions

- **Decision 1 B (owner, 2026-12-21).** Write each answer to `inbox/questionnaire` on the orphan branch `inbox` in private `gradear-dados`. This keeps responses out of the history and CI of `main`. After weekly import, the Mac replaces only `inbox` with an empty orphan branch. GitHub may temporarily retain unreachable objects.
- **Decision 2 A (owner, 2026-12-21).** Students submit their code from the privacy page to `POST /api/questionnaire/delete`. The route writes only `{ schemaVersion: 1, deleteHash }` to `inbox/deletions/<YYYYMMDDHH>-<uuid>.json` on the orphan branch `inbox`. The hash is the hexadecimal SHA-256 digest of the code. HTTP 202 confirms receipt. The weekly run on the Mac removes the matching answer, comment and derived opinion lines.
- **Decision 3 A (delegated by the owner, reversible).** Before writing, list the destination directory on `inbox` and count filenames starting with the current UTC hour (`YYYYMMDDHH`). Reject submissions at 60 per UTC hour per directory across the site. This avoids another service. Concurrent requests can see the same count.
- **Decision 8 A (delegated by the owner, reversible).** Hold batches with five or more answers for the same course and normalized professor within 24 consecutive hours for local review (matching `gradear-dados` ADR 0022).
- **Decision 9 A (delegated by the owner, reversible).** Set `GRADEAR_INBOX_TOKEN` only in Vercel Production so previews cannot write to the real inbox.

## Publication decisions

- **Decision 4 A (owner, 2026-12-21).** Publish pass rates separately in `data/reviews/pass-rates.json` under `schemas/pass-rates.schema.json`. Version 1 contains `schemaVersion`, `collectedAt` and `rates`. Each entry includes `course`, `professor`, `students`, `passed` and `provisional`, with optional `source`. Require `usualSeats` for provisional rates to check the participation threshold.
- **Decision 5 A (delegated by the owner, reversible).** Show rates on screen only. They do not affect schedule scores. Changed by ADR 0054: the official rate of a whole course counts in the difficulty balance.
- **Q23 A (owner, 2026-12-21).** Use the official 2024–2025 course rates UnB released in response to Tamburetei's LAI request. Read the public data only, credit the request and label these entries "oficial · UnB" (`professor: null`, `provisional: false`). Professor-specific rates remain provisional until Gradear obtains official figures through its own LAI request.
- **Decision 6 C (owner, 2026-12-21).** Preserve all three answer counts in `questionnaire.json`. For `fairExams` and `attendance`, use `{ yes, partly, no }` with `partly` meaning "Em parte" and "Às vezes" respectively. For `classEnd`, use `{ onTime, early, late }`. Require at least three answers in total per trait. Publish `material` and `tutor` as `{ yes, of }` when `of >= 3`, even with zero affirmative answers. The spreadsheet and groups retain their existing binary format and publication rules.
- **Decision 7 (delegated by the owner, reversible).** Label the optional `data/reviews/questionnaire.json` source "Questionário do Gradear".
