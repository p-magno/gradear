# 0018. Code layout: `src/` by subject, tests in `tests/`

- **Date:** 2026-12-12
- **Status:** Accepted

Product code lives in `src/`, split by subject: `src/engine` (meeting times, bit masks, hard constraints, generation), `src/criteria`, `src/scoring`, `src/transcript`, `src/adapters/unb` and `src/app` (Next.js screens). Tests live in `tests/` (unit, property and end-to-end), apart from the code.

**Owner's reason:** it keeps the pure engine (ADR 0004) and the university adapters (ADR 0011) visibly apart from the screens, and lets SonarQube (`sonar.sources=src`) and StrykerJS target product code with one line each.

## Considered Options
- Tests next to each file (colocation): easier to find a file's test, but Sonar and Stryker must exclude `*.test.ts` and end-to-end tests still need their own folder.
- Several packages in one repository (monorepo with npm workspaces): a reusable engine package for v2, but much more configuration and a slower CI now.
- Next.js defaults without `src/` (`app/` and `lib/` at the root): follows the docs literally, but mixes rules and screens.
