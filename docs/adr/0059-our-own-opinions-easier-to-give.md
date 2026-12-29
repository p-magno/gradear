# 0059. Our own opinions, easier to give and clear about when they count

- **Date:** 2026-12-28
- **Status:** Accepted
- **Relates to:** ADR 0010, ADR 0035, ADR 0044, ADR 0046, ADR 0055

The outside sites of opinions are often down, and the owner asked for the opinions of Gradear itself to be solid. By 2026-12-28 the questionnaire had no answers. The classes of 2026.2 had ended on 2026-12-14, but the site only knew the dates of 2027.1, so nobody could rate the term that had just ended.

## Decision

Delegated by the owner, reversible.

- **2026.2 has its dates:** classes from 2026-08-10 to 2026-12-14, from the [calendar of activities](https://saa.unb.br/wp-content/uploads/2026/06/2026_2_Calend_Ativ_Grad_25_06_2026.pdf) of the SAA. The open page, the route and the invitation read the same dates.
- **The newest term that is over comes chosen** on `/avaliar`. It is still on the screen before the questions and during them.
- **An answer that was not sent is a draft on the device.** It holds the course, the professor, the term, the answers and the comment, never the result nor the consent to send it. There is one draft, the latest. The open page offers to go on or to erase it, and the invitation brings it back when the same class is picked.
- **The draft lasts seven days,** since a comment is personal and the device may be shared. It is erased when the answer is sent, when the student erases it or the transcript, or the first time the questionnaire looks for it after that. The privacy page says so.
- **After sending, the site says from which Sunday the answer may count.** The round runs on Sunday morning, so an answer sent on a Sunday gets the next one. The text also says that a rating needs three answers and that a comment is reviewed first.
- **"De onde vêm as opiniões" tells the day each source was last read.** The day already came in the public file (`collectedAt`).
- **"Ninguém avaliou ainda." with "Seja a primeira pessoa"** only for a professor with no review and no sentence in any course. Whoever has something elsewhere keeps the text of before.

## Limits of this approach

- **The Sunday is a forecast.** The round depends on the Mac of the owner and on the checks of GitHub. Five or more answers about the same class within 24 hours wait for the owner (ADR 0035).
- **The day of a source is the one in its file.** The groups come empty, with the day of the round, when it had no permission to read them, so no day is shown then. The questionnaire has no such sign: its day is the one of the round, even if the inbox could not be read.
- **"Ninguém" means nobody in the sources of Gradear.**
- **A term that comes chosen may be sent by mistake** by who took the class before.

## Considered Options

- **Wait for the turn of the year,** when 2026.2 would enter by itself: loses the days right after the classes.
- **Keep the draft until it is sent:** a comment could stay for months on a shared computer.
- **One draft for each class:** more to explain and to erase, for a case that should be rare.
- **Fewer required questions:** changes the format in the two repositories and ADR 0035. It is for the owner to decide.
