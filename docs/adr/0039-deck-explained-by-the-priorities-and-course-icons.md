# 0039. The deck is explained by the priorities, and courses have icons

- **Date:** 2026-12-22
- **Status:** Accepted
- **Relates to:** ADR 0003, ADR 0032, ADR 0033, issues #148 and #149

Prototype V17 showed the deck of weeks as a card game: a hand of three weeks, priority cards with a multiplier, and "Jogar carta" to count the score. Prototype V18 drew 45 pixel-art icons for 133 course codes.

## The owner's decision

The deck stays, without "Jogar carta". The icons go to every course of the prototype.

**Owner's reason:** he liked both very much, but playing a card made little sense, since the score is already on the card before it is played.

## Rules

Delegated by the owner, reversible.

- The card on top shows its score. Beside it, each priority is a card with its weight (×8, ×4, ×2, ×1, ×0) and the points it gave to that week. Nothing has to be pressed to see where the score comes from.
- A new weight deals the deck again from the best week. The weeks already kept stay kept, and one is never kept twice.
- "Passar" is now "Descartar". Swiping, the arrow keys and "Desfazer" work as before.
- The icon stands on the colour the course already has on the screen; in the search, on the colour of its area. It is decoration: the name is always beside it.
- Twelve courses offered at Gama with codes of other units (Cálculo, Física, Química and others) use the drawings of the same subject. Courses with no drawing have no icon.

## Considered Options

- Hide the score until the card is played (it gives "Jogar" a purpose, and makes every comparison slower).
- One generic icon for each unit of the university (it would cover everything and identify little).
