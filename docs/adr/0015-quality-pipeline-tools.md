# 0015. Quality pipeline tools

- **Date:** 2026-12-12
- **Status:** Accepted

The quality pipeline uses Vitest (unit tests), fast-check (property tests, such as "no generated schedule has a clash"), Playwright (end-to-end), StrykerJS (mutation), ESLint and Prettier, npm audit and SonarQube Cloud with a required quality gate.

**Owner's reason:** these follow his standard quality pipeline for every project; between the options it allows for JavaScript tests, Vitest is faster and handles TypeScript natively.
