# 0051. What the free seats mean at each stage of the enrollment

- **Date:** 2026-12-24
- **Status:** Accepted
- **Relates to:** ADR 0030, ADR 0038, ADR 0041. It replaces the warning about reserved seats of `specs/004-equivalents-and-every-campus`.

The seats on the screen are the offered ones minus the taken ones, from the public list of SIGAA. That list does not say how many are reserved for other degrees, so a student may see five free seats and be able to take none. The site only warned about it when a section was on another campus: it said nothing about the sections of Gama, repeated itself in every section, and would be wrong in the extraordinary enrollment.

## The owner's request

To know whether the seats left after the result are reserved for other degrees.

## What UnB says

| Stage | Rule | Source |
|---|---|---|
| Enrollment and second round | Some or all of the seats of many sections may only be taken by students of certain degrees, and the reservations may change between the stages | [Manual do Calouro 2026.2](https://vempraunb.unb.br/wp-content/uploads/manual_do_calouro_2026_2.pdf), "Reserva de vagas" |
| Extraordinary enrollment | First come, first served | The same guide, and the tutorial below |
| Extraordinary enrollment | "tanto as prioridades quanto as reservas por curso não são levadas em conta" | [Enrollment tutorial of the DEG](https://deg.unb.br/wp-content/uploads/tutorial_matricula_texto.pdf), item 5 |

Where to check: on the enrollment screen of SIGAA, after signing in, one symbol means "A turma possui reservas para seu curso" and another means that the section is reserved for other curricula (the same tutorial).

**The weak point.** Only the tutorial says that the reservations stop applying. It has no date and its screens are from 2021. The guide of 2026.2 confirms the order of arrival and does not repeat the sentence about the reservations. For the same reason the screen speaks of "um símbolo" and does not quote its label.

## Decision

Delegated by the owner, reversible.

- One notice per screen, never one per section: above the codes in "Grade escolhida", and above the sections of the open week when at least one shows its seats.
- It never gives a number of reserved seats: it says that the public list does not tell.
- It changes by itself with the date (`src/adapters/unb/enrollment.ts`):

| Instant, in Brasília time | Notice |
|---|---|
| Until the end of 08/03, including the days between the first result and the second round | Some or all of the free seats may be reserved for other degrees, and where to check |
| From 09/03 to 10/03 at 14h | None: the second round is over and the extraordinary enrollment is not open |
| From 10/03 at 14h to the end of 15/03 | The reservations no longer apply; first come, first served |
| After that, or in a term without registered dates | None |

- The warnings about another campus are gone from the codes, from plan B and from the section details. The notice covers every campus, and none of them can contradict it.
- The page is built on another day, so the server renders no notice and the device decides, by the instant and not by its calendar day. A page left open checks again every minute.

## Consequences

- Every term needs its three instants in `enrollment.ts`. Without them the notice disappears instead of being wrong.
- The calendar gives days, not closing hours. A stage counts until midnight, so on its last day the notice may stay a few hours longer than the stage.
- If UnB publishes that the reservations also apply in the extraordinary enrollment, the second text has to change.

## Considered Options

- Keep the warning about another campus beside the new one: two notices for the same thing, and one of them wrong from 10/03 on.
- Announce the extraordinary enrollment between 12h and 14h of 10/03: useful for two hours, and one more text to keep true.
- Read the reservations from SIGAA: they are only visible after signing in, and Gradear does not ask for the password.
