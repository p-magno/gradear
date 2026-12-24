# 0046. A limit for each connection in the questionnaire

- **Date:** 2026-12-22
- **Status:** Accepted
- **Relates to:** ADR 0035 (changes item 4 and Decision 3 A)
- **Changed on:** 2026-12-24 (deletions gain a limit for each connection; answers sent at the same time are tried again)

The questionnaire accepted 60 answers an hour from the whole site, so one person could use them all and keep everyone else from answering. The count also relied on a GitHub listing that stops at 1,000 files: with more than that waiting in the inbox, new answers could be left out of the count and the cap would stop working.

## Decision

The owner chose to limit each person inside the code (alternative B, 2026-12-22).

- **Thirty answers in ten minutes for each connection** (number delegated by the owner, reversible). Each professor and course is an answer of its own, meant to take less than a minute (ADR 0035), so a student with two years of courses could pass ten alone. The window starts at the first answer. A refused attempt does not extend it. An attempt counts even when saving it fails, so that nobody can make the route call GitHub without end.
- **The IP address is used, and never kept.** ADR 0035 said the IP is never kept. That still holds for the address, but the route now reads it to make a code (HMAC-SHA-256) with a random key drawn when the server starts. Only the code, the count and the end of the window stay in memory. They never go to the response, the inbox, a commit or a log.
- **The code is erased when the window ends.** A timer does it. If Vercel has paused the server at that moment, the code goes after the server resumes, at the latest with the next answer, or when it is shut down.
- **The cap of the site goes from 60 to 400 answers an hour** and stays as the second barrier. It was first set at 200, on the same day; the 400 was delegated by the owner, reversible. Each answer writes one file to GitHub, which documents that, in general, no more than 80 content-generating requests per minute and 500 per hour are allowed ([secondary rate limits](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api#about-secondary-rate-limits), read on 2026-12-22). With the 60 deletions, the site writes at most 460 in an hour of the clock. A cap of 600 was considered and would pass that limit.
- **The count reads the Git tree of the inbox**, which holds up to 100,000 entries and says when it was cut. If it was cut, the count is unknown and the answer is refused. Deletions come first in the listing, so they are still counted and accepted.
- **Deletion requests have a count of their own:** 60 an hour for the site. Reaching the limit of answers never blocks a deletion.
- **The screen says why an answer was refused by a limit** and keeps what was answered while it is open (delegated by the owner, reversible). Any other failure keeps the general message.
- The privacy page and the text beside the send button say this in plain words.

## Deletions, 2026-12-24

Deletions had only the cap of the site, so one person could spend the 60 of an hour and keep everyone else from deleting an answer. The owner decided to fix it before the site is announced. The numbers are delegated by the owner, reversible.

- **Twenty deletion requests in one hour for each connection,** with the same technique: a code in memory, never the address. The kind of request enters the code, so the answers and the deletions of a connection are counted apart, one never blocks the other, and the two codes cannot be tied to each other.
- **Why twenty:** each answer has a code of its own, typed one at a time. A student with two years of courses passes ten answers, and twenty let them delete all of them at once. It is a third of the 60 of the site.
- **Why an hour and not ten minutes:** the cap of the site is of an hour. Ten requests in ten minutes would already be 60 in an hour. With a window of an hour, one connection makes at most 40 in an hour of the clock, when one window ends and another starts in it.
- **A code in the wrong format is refused first.** It does not count and does not reach GitHub. A code in the right format that belongs to no answer counts, since the site does not know which ones exist.
- **The screen says why:** "Muitos pedidos desta conexão. Tente de novo em até 1 hora." The code stays typed.

## Answers sent at the same time, 2026-12-24

GitHub says that parallel writes with this endpoint [conflict and must run one after the other](https://docs.github.com/en/rest/repos/contents#create-or-update-file-contents). Two answers in the same second meant that one was lost. Delegated by the owner, reversible:

- **A 409 is tried again**, up to five tries in all, after a random wait that starts at 0.15 to 0.3 seconds and may double each time. No new wait begins when it would end after eight seconds. Any other refusal is not repeated, except after a write that GitHub did not answer: from then on each new try first looks for the file, and always writes in the same place, so nothing is saved twice.
- **When GitHub says its limit was reached, nobody insists.** That copy of the server stops asking GitHub for the time GitHub gives, and for at least one minute, as the [documentation](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api#exceeding-the-rate-limit) asks. Meanwhile answers and deletion requests get the message to try again later. A longer wait is never replaced by a shorter one, and an answer whose count was under way when the limit came is not written.
- **Each call to GitHub has five seconds to answer.** With the count, the tries and the question below, nobody waits more than about 23 seconds.
- **A write that GitHub did not answer may have been done.** The site then asks whether the file of that answer is there. If it is, the answer is a success, with its own code. If it is not, the site writes again in the same place while the eight seconds last, so the same answer is never saved twice.
- **When there is still no way to know, the screen says so:** the answer may have been saved and does not need to be sent again. That device counts it as answered. The person still gets the code, because ADR 0035 promises a way to delete what was saved; if nothing was saved, the code erases nothing. The code goes only in the response, never to a log, to GitHub or to the memory of the server.
- **A deletion in the same doubt keeps the general message** and can be asked again, since it erases the same answer.
- Each try is a write for GitHub, so a burst of answers uses its limit per minute faster. With more than five answers in the same instant, some can still be lost, and the screen says so.

## Limits of this approach

- Each copy of the server counts apart, and the count starts over when a copy restarts. With several copies running, one connection can send more than thirty. The cap of the site is what holds then.
- Thirty in ten minutes is up to 180 in an hour, so one connection that insists can still use almost half of the 400 of the site.
- The 500 of GitHub are not only for the site: what the same account does on the web, by the API and by its robots may count too, and 460 leaves little room. The caps follow the hour of the clock and nothing holds the 80 per minute, so a burst can still reach the limit of GitHub. An answer refused by it is not saved, and the screen asks to try again later (see "Answers sent at the same time").
- Everyone behind the same Wi-Fi, such as the one at UnB, counts as one person. For deletions, twenty in an hour from the whole campus: whoever is refused waits up to an hour or uses the mobile network.
- Someone who changes address gets a new count.
- The address comes from `x-forwarded-for`, which Vercel overwrites. Without that header only the cap of the site applies. If the site moves away from Vercel, or behind a proxy, this must be reviewed.
- Concurrent requests can still read the same count of the site, as in ADR 0035.
- Two connections that insist, or one that reaches several copies of the server, can still use up the 60 deletion requests of an hour.

## Considered Options

- **A limit at the edge of Vercel:** counts across all copies and needs no code, but it is a setting in the panel, outside the tests and the repository.
- **Only empty the inbox after each import:** solves the listing, not the abuse.
- **Leave it as it was** until there is real abuse.
