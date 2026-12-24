# 0055. An open page to rate a professor

- **Date:** 2026-12-24
- **Status:** Accepted
- **Relates to:** ADR 0035 (changes item 3: the course no longer has to be on an opened transcript), ADR 0044, ADR 0046, and ADR 0040 of `gradear-dados`

The questionnaire was only offered to who opened a transcript, and by 2026-12-24 it had no answers.

## The owner's decision

Besides who opens a transcript, anyone may rate a professor on an open page. The answer carries the notice "sem histórico", and everything counts the same. The number still needs three answers or more. There is no other rule of quantity.

## Decision

Delegated by the owner, reversible.

- **`/avaliar`** asks for the course, the professor and the term, and then runs the same talk and the same route as the invitation (ADR 0044). There is no result to send, since it comes from the transcript.
- **What can be chosen** is in the data of the site: courses and professors of the published offering. Whoever does not teach in it cannot be rated, because the answer would match no section. The terms are the same two years of the invitation, and the current term only enters when its classes are known to be over (`src/adapters/unb/terms.ts`).
- **The answer says `origin: "open"`.** The answers of the invitation do not change, and without the field an answer counts as given after a transcript. The route refuses any other value, and an open answer with a result.
- **"N sem histórico"** goes on the line that already counts the answers, in the details and on the cards of the week, only when there is at least one. It is a count over the professor and course, never a mark on one comment, which would point at one answer.
- **Two links lead there:** "Avalie aqui" in `/opinioes`, and "Já teve aula? Avalie" under a professor with no rating in that course. The second one brings the course and the professor after the `#`, which the browser never sends to the server.
- **One answer for each professor and course on a device,** in the same list as the invitation: who answers in one place is not asked in the other. "Não perguntar de novo" silences the invitation, not the page. The list is read again right before sending, so a second tab does not send the same pair twice.
- **The route takes only the terms each screen offers.** On the open page, a term has to be over. From the invitation, any of its two years, since a mention may be on the transcript before the last day of classes.
- **The key is the same,** `NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE`. Off, the page answers 404 and the links are not there.

## Limits of this approach

What someone acting in bad faith can still do:

- **Rate without having taken the course.** Nobody checks it, and `/opinioes` says so.
- **Answer again from the same device,** by clearing the storage or in a private window. Three false answers are enough for a number where there was none. The burst filter only holds five or more for the same professor and course within 24 hours, so up to four in a day pass.
- **Pass for someone with a transcript.** The origin is told by the page. Who calls the route by hand can leave it out, and could already send any answer before this page. The notice informs; it is not a proof.
- **Name a term that is not over,** by calling the route by hand without the origin, only for the current one. The term is kept and never enters a number.
- **Fill the inbox** up to the limits of ADR 0046: 30 in ten minutes for each connection and 400 in an hour for the site.

What still holds: a comment is only shown after it is approved, bursts wait for the owner, and he can discard every answer about a professor at once.

## Considered Options

- **Only who opens a transcript:** the safest, and nobody had answered.
- **Open, but counting only from a larger number on:** refused by the owner.
- **Ask for an UnB e-mail:** would prove who is a student, and would end the anonymity and need accounts (ADR 0012).
- **A new screen for the open page:** two sets of questions to keep the same.
