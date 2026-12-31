# 0066. Name a curriculum without a number by its term

- **Date:** 2026-12-31
- **Status:** Accepted
- **Relates to:** ADR 0005 and 0012 (the choices live in the address and in the browser), ADR 0065 (the shift beside the code), ADR 0067 (the credit limit)

## Context

The data has 112 degrees, and the field "Curso" listed 99. The reader only took a code such as 6360/2, and refused the others without a word:

- 73 curricula come from a copy of the community that never had the number of SIGAA. Their code in the data starts with "nf-" and has the degree, the type and the term. None is confirmed.
- 105 are versions from before SIGAA, with a negative number, such as 3417/-2.

Thirteen degrees had only these: Ciência da Computação, Ciências Contábeis, Ciências Naturais, Comunicação Social - Jornalismo, Direito, Educação Física - Ciclo Básico, Engenharia de Redes de Comunicação, Estatística, História, Letras - Língua Inglesa e Respectiva Literatura, Música - Trompa, Pedagogia and Psicologia. Nobody decided to leave them out: the reader was written when the data had only official curricula, and these came later the same day.

## Decisions

All of them delegated by the owner, reversible. The text of the option is new on the screen, so the owner sees it before the merge.

### What enters

- Every copy without a number enters, always as "unconfirmed", whatever its file says, with the notice the screen already has.
- An old version enters only when the degree has no version with a number. Two rules were weighed:
  1. **Only when the degree has nothing else, not even a copy.** Fewer options, but História would show only an unconfirmed copy and hide two versions whose hours match.
  2. **When the degree has no version with a number.** Chosen. With today's data the two rules differ only in História and in Comunicação Social - Jornalismo.

  The rule is one function, `withoutReplacedVersions`, with its own test.

### How it is written

- The term, the shift when a public document confirms the code of the degree (ADR 0065), and the type when the data tells: "2024.2 licenciatura", "2019.2 bacharelado", "2019.2 diurno". Neither "nf-" nor the negative number shows anywhere. If two versions of a degree still read the same, the second one gets "(2)".
- The shift of the old versions of História holds for them too. The open data of UnB names the 3476/-2 (2017.1) "HISTÓRIA - BRASÍLIA - - N - Licenciado", and the course project gives the day to the code 3417, whatever the version.

### In what order

- The ones with a number come first and keep their order, so no degree that was already listed changes its first choice.
- Then come the ones without a number: what the hours confirm before what nobody confirmed, then the newest term. That is why História opens at "2019.2 diurno" and not at the unconfirmed "2020.1 licenciatura".
- "(atual)" never goes to a version without a number. The copy does not say which one is in force.

### In the address

The choice is saved as `m=6360-2`. A version without a number needs a value too:

1. **Words, type and term:** `m=direito-bacharelado-2019.2`. Chosen. It can be read, it is unique, and it stays the same while the data keeps the version.
2. **Only the degree:** `m=direito`, which opens the newest one. Shorter, but it forgets which version the student picked.
3. **A short computed code:** `m=x7f3a9`. Short, but nobody can read it, and two curricula could get the same one.
4. **Not saving it.** Nothing new in the address, but the student would pick the degree again at every visit.

`m=6360-2` is written and read as before. The text of the address is only compared with the curricula that were loaded: nothing is built from it.

## Consequences

- The field lists the 112 degrees. The 99 that were there keep the same first choice, order and "(atual)"; 39 of them gain copies at the end of the list.
- If a version leaves the data, its link opens with no degree chosen, and the site does not pick another one in silence. When SIGAA's number of one of these is found, the links to the copy stop working the same way.
- The curriculum in a transcript is still read only by its number, so a student of one of these degrees picks it by hand.
- A curriculum that still cannot be read is told by the notice that was there, by its degree and term.
- No copy tells the maximum of hours for a term, so the search uses the published limit, as with no degree chosen, and the screen does not call it the limit of the curriculum (ADR 0067). The three old versions that enter have their own.
- The site shows no notice for a version whose hours match, in any degree, so the two old ones of História have none.
