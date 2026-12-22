# 0046. A limit for each connection in the questionnaire

- **Date:** 2026-12-22
- **Status:** Accepted
- **Relates to:** ADR 0035 (changes item 4 and Decision 3 A)

The questionnaire accepted 60 answers an hour from the whole site, so one person could use them all and keep everyone else from answering. The count also relied on a GitHub listing that stops at 1,000 files: with more than that waiting in the inbox, new answers could be left out of the count and the cap would stop working.

## Decision

The owner chose to limit each person inside the code (alternative B, 2026-12-22).

- **Thirty answers in ten minutes for each connection** (number delegated by the owner, reversible). Each professor and course is an answer of its own, meant to take less than a minute (ADR 0035), so a student with two years of courses could pass ten alone. The window starts at the first answer. A refused attempt does not extend it. An attempt counts even when saving it fails, so that nobody can make the route call GitHub without end.
- **The IP address is used, and never kept.** ADR 0035 said the IP is never kept. That still holds for the address, but the route now reads it to make a code (HMAC-SHA-256) with a random key drawn when the server starts. Only the code, the count and the end of the window stay in memory. They never go to the response, the inbox, a commit or a log.
- **The code is erased when the window ends.** A timer does it. If Vercel has paused the server at that moment, the code goes after the server resumes, at the latest with the next answer, or when it is shut down.
- **The cap of the site goes from 60 to 200 answers an hour** and stays as the second barrier.
- **The count reads the Git tree of the inbox**, which holds up to 100,000 entries and says when it was cut. If it was cut, the count is unknown and the answer is refused. Deletions come first in the listing, so they are still counted and accepted.
- **Deletion requests stay as they were:** a count of their own, 60 an hour for the site, and no limit for each connection. Reaching the limit of answers never blocks a deletion.
- **The screen says why an answer was refused by a limit** and keeps what was answered while it is open (delegated by the owner, reversible). Any other failure keeps the general message.
- The privacy page and the text beside the send button say this in plain words.

## Limits of this approach

- Each copy of the server counts apart, and the count starts over when a copy restarts. With several copies running, one connection can send more than thirty. The cap of the site is what holds then.
- Thirty in ten minutes is up to 180 in an hour, so one connection that insists can still use most of the 200 of the site.
- Everyone behind the same Wi-Fi, such as the one at UnB, counts as one person.
- Someone who changes address gets a new count.
- The address comes from `x-forwarded-for`, which Vercel overwrites. Without that header only the cap of the site applies. If the site moves away from Vercel, or behind a proxy, this must be reviewed.
- Concurrent requests can still read the same count of the site, as in ADR 0035.
- One person can still use up the 60 deletion requests of an hour.

## Considered Options

- **A limit at the edge of Vercel:** counts across all copies and needs no code, but it is a setting in the panel, outside the tests and the repository.
- **Only empty the inbox after each import:** solves the listing, not the abuse.
- **Leave it as it was** until there is real abuse.
