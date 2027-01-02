# System design

How Gradear works today, why it holds on enrollment day, where it breaks first, and what v2 adds. Decisions that are already made point to
their ADR; the open ones are listed at the end with who decides.

## 1. What the system must do

| Need | Target |
| --- | --- |
| Every possible schedule, scored and explained | First results in under 1 s for a usual choice (up to 8 courses) on a mid-range phone |
| Enrollment day | Thousands of students in the same hours, without the site slowing down |
| Fresh data | Seats change by the hour during enrollment; the offering changes weekly the rest of the term (ADR 0002) |
| Privacy | The transcript never leaves the device; no accounts in v1 (ADR 0009, ADR 0012) |
| Cost | Free tiers only until the product pays for itself |
| Works badly connected | Last data available offline (#29) |

## 2. Architecture today: static site, computation on the device, offline data pipeline

```mermaid
flowchart LR
  subgraph home["My computer"]
    S["SIGAA page saved by the browser"] --> C["Collectors (Python)"]
    U["UnDb API"] --> C
    A["AvaliaUnB public pages"] --> C
  end
  C -->|"validated JSON, one commit per run"| D[("gradear-dados (private)")]
  D -->|"read-only token at build time"| B["Vercel build"]
  B --> CDN["CDN: pages, scripts and term.json"]
  CDN --> UI["Browser: screens"]
  UI <-->|"postMessage"| W["Web Worker: engine and score"]
  UI <--> L[("localStorage: choices, transcript codes")]
  CDN -. "cached copy" .-> SW["Service worker (offline)"]
```

- **No server does work per student.** The CDN serves the same files to everyone; the search runs in a Web Worker on the student's device
  (ADR 0004). The enrollment spike becomes a CDN cache hit, which is what CDNs are built for.
- **The data are a build artefact.** Collectors publish JSON validated by JSON Schema in `gradear-dados` (ADR 0016); the build reads it with a
  read-only token and drops what the screen does not show, such as ratings while they are off (ADR 0028).
- **University-specific code sits behind adapters** (ADR 0011): meeting-time codes, campuses, terms, transcript format, offering file.

### Numbers measured on 2026-12-19

| What | Value |
| --- | --- |
| FCTE offering 2027.1 | 133 courses, 229 sections; 87 KB of JSON, 7 KB compressed |
| My 6 courses | 1,368 schedules, 336 with all required, about 30 ms in the browser |
| Synthetic 8 courses × 6 sections | 507,561 schedules in 2.6 s with the twelve criteria |
| Whole UnB (estimate, not measured) | about 40 times the FCTE: around 3–4 MB of JSON, 0.3 MB compressed |

## 3. Where it breaks first, and the answer

| Pressure | What happens | Answer |
| --- | --- | --- |
| Many students at once | Nothing reaches a server but static files | CDN; health probe twice an hour (#59) |
| Many sections per course | Search grows multiplicatively | Today: clash pruning, credit pruning, top-k heap. Next: **branch and bound** (below) |
| Search blocks the screen | — | Web Worker, cancelled by the next search (#14) |
| Seats change hourly | A build is the only way new data reach the site | **Deploy hook**: a commit in `gradear-dados` triggers a Vercel rebuild (about 1 minute) |
| SIGAA refuses automated search | Freshness depends on someone saving the page | Saved page read by the collector (gradear-dados ADR 0008); see open decision 4 |
| Bad data | A wrong time would show a schedule with a hidden clash | Schema in CI, unknown codes refused, every rejected section listed, hours cross-checked |
| Weak connection | — | Service worker with the last data and the date they were collected (#29) |
| Opinions about people | Legal and reputational risk | Ratings behind a switch (ADR 0028), public correction form (ADR 0029), counts always shown |

**Branch and bound.** The score is a weighted mean of values between 0 and 1. For a partial schedule, each criterion can report the best value
it could still reach (for example, "no Saturday class" stays 1 only while no Saturday section is picked). The weighted mean of those optimistic
values is an upper bound; when it is below the k-th best score already kept, the whole branch is skipped. It changes no result, only the time:
the brute-force property test that guards the generator today guards this too.

## 4. Enrollment day, step by step

1. The week before, the collector runs daily; each run commits, and the deploy hook rebuilds the site.
2. A student opens the site: HTML and scripts from the CDN, `term.json` once (7 KB for the FCTE), then the service worker keeps a copy.
3. The student picks courses; the Web Worker searches and scores on the phone. The server sees nothing.
4. Seats run out: in the second round the next collector run updates `seats`, full sections leave the search (ADR 0038), and the page shows when the data were
   collected, so nobody trusts a stale number.
5. If the site is down, the uptime check fails in GitHub Actions; if SIGAA changes its page, the collector's parse stage fails and its health
   alert fires, and the site keeps the last good data.

## 5. What v2 adds

| Feature | Why it needs more than a static site | Shape |
| --- | --- | --- |
| Graduation planner (#35) | Term-by-term planning over the whole curriculum is a larger search (ADR 0004 already places it on a server) | A function that receives pending courses and constraints and returns a plan; a constraint solver behind a port |
| Accounts (#36) | Keep weights and plans across devices | An identity provider; the transcript still stays on the device |
| Crowd criteria and votes (#37) | Shared state written by many people | A database with one vote per account, rate limits and moderation |
| Whole university (#39) | 40 times more data | One file per academic unit plus a small index; the screen loads only the units in use |
| Other universities (#41) | — | One adapter set per university (ADR 0011) |

## 6. The flow inside the site

Each stop answers one question only, and the past is never on the same screen as the plan (ADR 0043).

```mermaid
flowchart LR
  A["1. Já cursei<br/>PDF, by hand or skip"] --> B["2. Quero pegar<br/>what is left, by semester, or the search"]
  B --> C["3. Achar a grade<br/>two questions and the deck"]
  C --> D["4. Levar ao SIGAA<br/>codes, calendar, record"]
  D -. "the result is out" .-> C
  D -. "optional invitation" .-> E["Talk with the calendar"]
  C <-. "at any moment" .-> F["Weights, campus, equivalents, compare"]
```

**Who owns each piece of data.** A piece of information has one owner; the screens read from it and never keep a copy.

| Data | Where it lives | Does it leave the device? | Who changes it |
| --- | --- | --- | --- |
| Passed courses, curriculum and past professors | `localStorage`, `gradear.transcript` | Never | Stop 1 |
| List, weights, campus, pinned sections, screen | The address, after the `#` | Only if the student shares the link | Stops 2 to 4 |
| Hours marked "Não posso" | `localStorage`, `gradear.blocked` | Never, not even in the link | Stops 3 and 4 and "Semana" |
| Answers and place in the deck | `sessionStorage`, by offering | Never | Stop 3 |
| Kept weeks | `localStorage`, by term | Never | Stops 3 and 4 |
| Sections as last seen | `localStorage`, `gradear.seen`, by term | Never | Each visit; what is unread waits for the student |
| What was already asked | `localStorage`, `gradear.questionnaire` | Never | The talk and `/avaliar` |
| An answer about a professor | Private inbox | Only on the last button, "Enviar" | The talk, from the invitation or from `/avaliar` |

**Rules that keep impossible states out**

- The schedules are always computed from what is above; no screen keeps a finished one. When the list or the campus changes, the search runs again.
- The path knows on which offering it was walked: when the sections change, it starts again and says so.
- A course without a section has one reason only: an activity with a supervisor, another campus, no section this term, or we do not know. The screen says which.
- The invitation waits for three things: a week on screen, someone to review and no tour open. It never blocks the screen.
- The tour lends example courses and takes them back at the end; what the student chose on the way stays.

**Where a comment comes from.** The sources add up to one summary for each professor and course (`src/app/ratings/summary.ts`), which the deck, the
week, the comparison and the result all read. A new source changes no screen: it changes the data file and the page "De onde vêm as opiniões".

## 7. Decisions

**Delegated (cheap to undo), to do when needed:** the deploy hook from `gradear-dados` to Vercel; branch and bound in the generator; one data
file per academic unit when the whole university arrives.

**Mine (expensive to undo), one at a time, each with options and a recommendation when it is next:**

1. Server stack and hosting for the graduation planner (D201, #33).
2. Identity provider for accounts (D202, #34).
3. Database for crowd criteria and votes.
4. How SIGAA data are refreshed during enrollment: the saved page by hand, a scheduled run of a real browser on my computer, or
   another source.
