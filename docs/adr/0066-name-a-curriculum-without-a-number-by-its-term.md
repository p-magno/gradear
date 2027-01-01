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

The owner chose the text of the options on 2026-12-31, after seeing the screens. The rest is delegated by the owner, reversible.

### What enters

- Every copy without a number enters, always as "unconfirmed", whatever its file says, with the notice the screen already has.
- An old version enters only when the degree has no version with a number, except the three that were already published, below. Two rules were weighed:
  1. **Only when the degree has nothing else, not even a copy.** Fewer options, but História would show only an unconfirmed copy and hide two versions whose hours match.
  2. **When the degree has no version with a number.** Chosen. With today's data the two rules differ only in História and in Comunicação Social - Jornalismo.

  The rule is one function, `withoutReplacedVersions`, with its own test.

### How it is written

Three texts were proposed, and the owner chose the first:

1. **"2019.2 bacharelado".** Chosen.
2. **"desde 2019.2, bacharelado".**
3. **"2019.2 bacharelado (não confirmada)".** It repeats in the option what the notice right below already says.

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

### When the official number comes

**Required by the owner:** when a version without a number gets the one of SIGAA, the provisional address and the choice saved on the device must go on opening the same version. How it is done was delegated by the owner, reversible:

- `src/curriculum/official-codes.ts` has one line for each version that got its number, from the provisional code, as the address writes it, to the official one: `"direito-bacharelado-2019.2": "1234/1"`. It starts empty. A test checks the form of every line, but not whether the two codes are the same curriculum.
- **The order:** the line enters the site before the official number enters the data, or together with it. It stays for good, as old links go on using the code on its left.
- `findCurriculum` looks for the very code and, if it is not loaded, for its official one. Every screen finds the chosen version there. The address and the saved choice keep the provisional code until the student picks another version.
- A version whose official one is loaded leaves the list, so the student does not see the same curriculum twice while the data has both. Until then it stays.
- The three old versions that were on the site before any number, 2019.2 and 2017.1 of História and 2016.1 of Comunicação Social - Jornalismo, stay when another version of the degree appears with a number. They are a fixed list in `src/curriculum/unnumbered.ts`, and not something read from the lines above, so it also holds when the version with the number was never provisional. Each one leaves when its own official code is loaded.
- What another version replaces is no refusal when it cannot be read. One of those three is, even in a degree that has a number.

## Consequences

- The field lists the 112 degrees. The 99 that were there keep the same first choice, order and "(atual)"; 39 of them gain copies at the end of the list.
- If a version leaves the data, its link opens with no degree chosen, and the site does not pick another one in silence. The choice saved in the browser stays as it was, so it opens again if the version comes back.
- If the official number enters the data without its line, the copy stays beside it and its link goes on opening the copy, until the copy leaves the data: from then on the link opens with no degree chosen, and the line brings it back.
- The curriculum in a transcript is still read only by its number, so a student of one of these degrees picks it by hand.
- A curriculum that still cannot be read is told by the notice that was there, by its degree and term.
- No copy tells the maximum of hours for a term, so the search uses the published limit, as with no degree chosen, and the screen does not call it the limit of the curriculum (ADR 0067). The three old versions that enter have their own.
- The site shows no notice for a version whose hours match, in any degree, so the two old ones of História have none.
