# Feature Specification: v2 — Graduation Planning, Crowd Criteria and the Whole University

**Feature Branch**: `003-v2-graduation-crowd-and-university` · **Created**: 2026-12-12 · **Milestone**: `v2`

## User Stories

1. **Graduate as early as possible (P1)**: a server plans, term by term, the shortest path to graduation from the transcript, prerequisites, credit limits and the offering (hybrid, ADR 0004).
2. **Accounts (P1)**: login arrives for the features below (ADR 0012).
3. **Criteria chosen by students (P2)**: students propose criteria and vote; the most voted become official; new students start from what seniors of their degree prioritise (ADR 0003).
4. **Semester retrospective (P2)**: at the end of the term the student says whether the schedule was good and the weights adjust (ADR 0003). The same screen gives back a card to share as a story, made only from what Gradear already has on the device: the schedule kept for the term, the offering and the transcript (see "Retrospective card" below).
5. **The whole university (P1)**: every campus and degree of UnB (ADR 0001).
6. **Historical pass rates (P3)**: a criterion fed by historical approval data.
7. **Other universities (P3)**: a benchmark of what can be generalised, using the ports of ADR 0011.

## Retrospective card (T204)

Idea from the "Wrapped" that a third-party SIGAA app showed at UnB in December 2026: a vertical card with the numbers of the term, made to post as a story.

- **In:** classes after 18h over the term (weekly night slots × weeks of the academic calendar), days on campus, hours of class, free weekday, number of courses and credits, the professors of the term with their rating, and one line from the retrospective answer ("the schedule was good / it was not").
- **Out:** class partners, number of classmates, attendance and absences. They exist only behind the student's own SIGAA login, and Gradear never asks for the SIGAA password: the offering comes from the public pages (ADR 0008) and the transcript from the file the student opens in the browser (ADR 0012). No other student is ever named on a card.
- The card is drawn on the device and saved as an image by the student; nothing is sent to a server to make it.
