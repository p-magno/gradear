# Gradear

[![CI](https://github.com/p-magno/gradear/actions/workflows/ci.yml/badge.svg)](https://github.com/p-magno/gradear/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)
[![Quality Gate Status](https://sonarcloud.io/api/project_badges/measure?project=p-magno_gradear&metric=alert_status)](https://sonarcloud.io/summary/new_code?id=p-magno_gradear)
[![Coverage](https://sonarcloud.io/api/project_badges/measure?project=p-magno_gradear&metric=coverage)](https://sonarcloud.io/summary/new_code?id=p-magno_gradear)

Gradear builds every conflict-free schedule a student can take next term, gives each one a score from 0 to 100 with
the reason behind every point, and helps them compare and choose. It starts at the University of Brasília (FCTE).

**Documentation:** <https://p-magno.github.io/gradear/> (the specs, the glossary, the decisions and the changelog).

> **Status:** building v0.1, starting with the quality pipeline. The decisions are recorded in [`docs/adr/`](docs/adr/) and the vocabulary in [`GLOSSARY.md`](GLOSSARY.md).

## Roadmap

Every milestone ships as fast as possible:

- **v0.1** — the schedule engine, criteria and scores, with the three review sources, for the owner.
- **v1** — FCTE classmates, before the 2027.1 enrollment.
- **v2** — graduation planning, criteria voted by students, the semester retrospective and the whole university.

## Development

```sh
npm ci            # install the dependencies
npm run dev       # start the app on http://localhost:3000
npm test          # run the unit and property tests
npm run test:e2e  # run the end-to-end tests in a real browser
```

Mutation testing (StrykerJS) is slow, so it is not part of `npm test` or the pull request checks.
`npm run test:mutation` mutates `src` (except screens and Next.js wiring), writes the report to
`reports/mutation/` and fails when a group is under its floor: 70% in `src/engine` and `src/criteria`,
50% in the rest. The `Mutation` workflow runs it every Monday and on demand, and keeps the report for 90 days.

The Node.js version is pinned in `.nvmrc`.

## Security

Report vulnerabilities privately, as described in [SECURITY.md](SECURITY.md).

## License

[GNU AGPL-3.0](LICENSE) ([ADR 0007](docs/adr/0007-agpl-3-0-license.md)). Data from UnDb and the evaluation spreadsheet
are used with their owners' permission and are not part of this repository.

## Application health

The health endpoint, the feature switches and the production check are described in [Application health](https://p-magno.github.io/gradear/health/).
