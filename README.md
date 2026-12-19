# Gradear

[![CI](https://github.com/p-magno/gradear/actions/workflows/ci.yml/badge.svg)](https://github.com/p-magno/gradear/actions/workflows/ci.yml) [![License: AGPL-3.0](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](LICENSE)

Gradear builds every conflict-free schedule a student can take next term, gives each one a score from 0 to 100 with
the reason behind every point, and helps them compare and choose. It starts at the University of Brasília (FCTE).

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

The Node.js version is pinned in `.nvmrc`.

## License

[GNU AGPL-3.0](LICENSE) ([ADR 0007](docs/adr/0007-agpl-3-0-license.md)). Data from UnDb and the evaluation spreadsheet
are used with their owners' permission and are not part of this repository.

## Application health

GET /api/health returns a non-cached status and public feature switches.
GRADEAR_EXPERIMENTAL_CRITERIA=1 enables the experimental criteria flag. The
future criteria UI must read the flag before rendering. Vercel environment changes
apply to new deployments. Never put personal data or tokens in flags.

To check the production deployment, set the Actions variable GRADEAR_HEALTH_URL
to the complete HTTPS URL ending in /api/health. The Vercel health workflow probes
twice an hour on the default branch. A failure uses GitHub Actions notifications.
Unset the variable to disable. No production URL is assumed.

In Vercel runtime logs filter for app_failure. Only client or server labels are
reported by the application. Check with npm run test:coverage and npm run test:e2e.
