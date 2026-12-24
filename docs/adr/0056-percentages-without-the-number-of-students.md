# 0056. Percentages without the number of students

- **Date:** 2026-12-24
- **Status:** Accepted
- **Relates to:** ADR 0035, ADR 0043, ADR 0049, and ADR 0041 of `gradear-dados`

UnB answered two requests by the Lei de Acesso à Informação with percentages by term and no number of students: the failure of CCA0015 and CCA0077, and the approval of Cálculo 1 (MAT0025). A pass rate on the screen always comes with how many students are behind it, so these have no place in `rates`.

## The owner's decision

Publish them now, by term, saying that the number of students is missing. Replace them when UnB answers the larger request.

## Decision

The rest is delegated by the owner, reversible.

- `passRates` gains the optional list `percentages`. The site reads it apart from `rates` (`percentagesOf`), so nothing that reads a rate receives one without `students`.
- The line says "Reprovação" or "Aprovação", as UnB sent it. A failure is never turned into an approval, and the screen warns that the rest may include withdrawals.
- No average between terms: without the number of students there is no weight for each one.
- Only the newest term is in sight. The others, the request and what the document leaves unsaid open on demand: the eight terms of Cálculo 1 would fill a phone.
- "2024.0" is written "verão de 2024 (2024.0)".
- The percentages are rounded on the screen, like every other rate. The data keep the decimals of the document.
- The rate of 2022.1, with its number of students, stays above them.
- They do not affect the score: nobody knows how many students are behind them.

## Consequences

- The public file grows by 265 bytes compressed, to 313 KB of the 350 of ADR 0049.
- They are only in the section details, not on the cards.
- Without the list in the data the screen is the same as before.

## Considered Options

- One line with all the terms: long on a phone, and eight numbers beside a rate read as one.
- A small chart: it would draw a trend out of numbers that cannot be weighed.
- Hide them until the larger answer arrives: against the decision of the owner.
