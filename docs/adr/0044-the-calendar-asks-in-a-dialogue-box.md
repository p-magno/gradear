# 0044. The calendar asks in a dialogue box

- **Date:** 2026-12-22
- **Status:** Accepted. The owner tried a local version and approved it on 2026-12-22, with the default font.
- **Relates to:** ADR 0035, which stays in force for what is asked, sent and kept.

The invitation to review a professor was a modal window with a list and a long form. The owner asked for something friendly, in the style of the dialogue boxes of Stardew Valley, that does not clash with the site.

## Decision

- The mascot of the site speaks in a box at the foot of the screen: a portrait over the cerrado, one sentence that writes itself, and the answers under it. One question at a time, ten touches, and an optional comment at the end.
- Colours, landscape and mascot are the ones of the site. Only the voice of the calendar uses a pixel font.
- **The font of the game is not used.** The versions on the internet are made by fans and free for personal use only, and this is a public site with open code. The default is Jersey 10 (SIL Open Font License); Pixelify Sans, VT323 and the font of the site were on the local version for the owner to compare.
- It appears 1.5 s after a week is on screen (the week, the list, the comparison or the result), never while the student is still choosing and never during the tour. Delegated by the owner, reversible.
- It is not modal: it does not take the focus when it appears, the codes stay within reach, and Esc puts it off. "Agora não" and "Não perguntar de novo" are remembered as before.
- The whole sentence reaches a screen reader at once, and nothing moves for who asked for less motion.
- The first screen tells, beside the PDF button, that the invitation may come and that answering is optional.

## Considered Options

- The font of the game: see above.
- A wooden box, as in the game: tried first, and refused by the owner because it clashed with the site.
- A fixed card on the page: it interrupts nobody, and nobody sees it.
- Right after the transcript is read, as before: more people see it, in the middle of what they came to do.
