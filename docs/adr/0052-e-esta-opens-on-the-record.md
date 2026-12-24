# 0052. "É esta" opens on the record

- **Date:** 2026-12-24
- **Status:** Proposed. The owner decides after seeing the test below.
- **Relates to:** ADR 0012, ADR 0033, ADR 0040. If accepted, it changes the sentence of ADR 0033 that keeps the record as a complement to the calendar.

"É esta" is the last screen: the chosen schedule, the SIGAA codes, plan B and the files to take away. It opens on the week, and the record is one touch away.

## The owner's request

To open the last screen on the record, with the option of going back to the week, above all after the improvements to the music. He expects the choice to divide opinions.

## Proposal

- "É esta" opens on **Disco**. **Semana** is the button beside it.
- The last view picked is kept on the device (`gradear.view`), not in the address: a shared link does not carry it.
- With no active criterion the record has no groove, so the screen opens on the week.
- "Sua semana" keeps opening on the calendar, where the times to avoid are marked.
- It is merged only after the new music is on the site.

## How it will be decided

A short test with classmates (#32): each one opens one of the two versions, copies the codes, and answers one question. The result goes to the owner before the merge.

## Consequences

- Who only wants to check the times needs one more touch, once: the device remembers.
- The SIGAA codes stay below either view. The record and the week do not have the same height, so the codes move on the screen.

## Considered Options

- Keep the week first: nothing changes for who came for the times, and fewer students find the record.
- Show both, one above the other: no choice to make, and the codes go further down on a phone.
