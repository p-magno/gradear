# Gradear

**English** | [Português (Brasil)](README.pt-BR.md)

[![Live](https://img.shields.io/website?url=https%3A%2F%2Fgradear.com.br%2Fapi%2Fhealth&label=gradear.com.br)](https://gradear.com.br) [![CI](https://github.com/p-magno/gradear/actions/workflows/ci.yml/badge.svg)](https://github.com/p-magno/gradear/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=p-magno_gradear&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=p-magno_gradear)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=p-magno_gradear&metric=coverage)](https://sonarcloud.io/summary/new_code?id=p-magno_gradear)

Gradear builds every conflict-free schedule a student can take next term, gives each one a score from 0 to 100 with
the reason behind every point, and helps them compare and choose. It covers the University of Brasília (UnB).

**Documentation:** <https://p-magno.github.io/gradear/> (the specs, the glossary, the decisions and the changelog).

**Open it:** <https://gradear.com.br>, with the 2027.1 undergraduate offering of 63 units of UnB, on its four campuses: 3,366 courses and 6,091 sections, read from SIGAA between 2026-12-19 and 23.

> **v0.1.0** (2026-12-19): the whole first version works for one student. Since then: a guided path of three questions, a new
> look, the codes ready for SIGAA and a plan B for each section. Next: five classmates test it (v1).

![Gradear on a computer: the week of the chosen schedule in a window over the cerrado, with its six courses and its score](docs/img/gradear-computador.png)

## What it does

- **Every possible schedule, nothing impossible.** It cuts only what cannot happen: a time clash, Gama and Darcy Ribeiro without
  time to travel, credits out of range, a course already passed ([ADR 0002](docs/adr/0002-only-impossible-constraints-cut-a-schedule.md)),
  or an hour the student marks with "Não posso" ([ADR 0069](docs/adr/0069-hours-the-student-cannot-take.md)).
- **A score from 0 to 100 with the reason for each point.** Twelve criteria (free lunch, free days, gaps, professor ratings,
  slots to avoid…) weighed by a priority list the student moves around ([ADR 0003](docs/adr/0003-weighted-score-with-gamified-weights.md),
  [ADR 0026](docs/adr/0026-criteria-thresholds-and-tier-weights.md)).
- **A path of three questions** takes the student from every schedule to one, with a funnel that shows how many are left after
  each answer ([ADR 0032](docs/adr/0032-a-guided-path-that-narrows-the-choice.md)).
- **The week as a calendar, as a table and as a record**, two or three schedules compared side by side, favourites, pinned sections,
  and the chosen one exported to a calendar file or a picture.
- **Ready for SIGAA**: the codes and sections to copy, and for each one what to take if it fills up.
- **The transcript stays on the device.** The SIGAA PDF is read in the browser; the courses already passed leave the
  schedules and the pending mandatory ones can be added at once ([ADR 0009](docs/adr/0009-transcript-parsed-in-the-browser.md)).
- **Professor ratings from UnDb, [AvaliaUnB](https://avaliaunb.com.br) and the @UnBGeral sheet**, added up into one rating and one total, with the month of the
  newest answer; beside a professor only AvaliaUnB is named, with its link and how many ratings are from there; only means of three answers or more, and no data is neutral, never negative
  ([ADR 0010](docs/adr/0010-review-sources-and-public-display.md), [ADR 0047](docs/adr/0047-avaliaunb-with-name-link-and-count.md), [ADR 0028](docs/adr/0028-real-offering-public-ratings-after-the-privacy-page.md)).

## How it works

| Part | Where | Data structure |
| --- | --- | --- |
| Meeting times such as `35M5 35T1` | `src/adapters/unb/meeting-time.ts` | one bit mask per weekday: a clash is one `&` |
| The search | `src/engine/generate.ts` | backtracking with pruning, and a binary heap that keeps the best N |
| The score | `src/criteria`, `src/scoring` | twelve pure functions and a weighted mean |
| Off the screen's thread | `src/planner` | a Web Worker that the next search cancels |
| The data | the private `gradear-dados` repository | JSON Schema contract, read at build time ([ADR 0016](docs/adr/0016-published-data-in-a-private-repository.md)) |

With my six courses of 2027.1, the search finds 336 schedules in about 30 ms.

## Roadmap

Every milestone ships as fast as possible:

- **v0.1** — the schedule engine, criteria and scores, with the three review sources, for me.
- **v1** — FCTE classmates, before the 2027.1 enrollment.
- **v2** — graduation planning, criteria voted by students and the semester retrospective.

## Development

```sh
npm ci            # install the dependencies
npm run data      # place the data: the invented sample, unless GRADEAR_DATA_DIR or GRADEAR_DATA_TOKEN is set
npm run dev       # start the app on http://localhost:3000
npm test          # run the unit and property tests
npm run test:e2e  # run the end-to-end tests in a real browser
```

Mutation testing (StrykerJS) is slow, so it is not part of `npm test` or the pull request checks.
`npm run test:mutation` mutates `src` (except screens and Next.js wiring), writes the report to
`reports/mutation/` and fails when a group is under its floor: 85% in `src/engine` and `src/criteria`,
80% in the rest. The `Mutation` workflow runs it every Monday and on demand, and keeps the report for 90 days.

The Node.js version is pinned in `.nvmrc`.

## Security

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## License

[GNU AGPL-3.0](LICENSE) ([ADR 0007](docs/adr/0007-agpl-3-0-license.md)). Data from UnDb and the evaluation spreadsheet
are used with their owners' permission and are not part of this repository, nor are the ratings and rewritten comments from the public pages of AvaliaUnB.
The instruments of "Tocar a grade" were recorded by Versilian Studios, in the public domain ([CC0 1.0](public/sounds/LICENSE.txt), [each recording](public/sounds/CREDITS.md)).

## Application health

The health endpoint, the feature switches and the production check are described in [Application health](https://p-magno.github.io/gradear/health/).
