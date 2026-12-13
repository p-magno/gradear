# 0017. Monthly DORA metrics computed from GitHub by an owned script

- **Date:** 2026-12-12
- **Status:** Accepted
- **Decides:** #3

A scheduled GitHub Actions workflow runs once a month (and on demand) a small script owned by this repository. It reads production deployments, merged pull requests and fix signals (`bug`-labelled issues, `revert` commits) through the GitHub API and writes the four DORA metrics (deployment frequency, lead time for changes, change failure rate, time to restore) to the documentation site. **A deployment is a production deploy of the site on Vercel** (ADR 0013), which Vercel reports to GitHub; a change failure is a production deploy that needed a fix or a revert. The metric calculations are pure functions with unit tests; the script is tooling, outside `sonar.sources` and the mutation targets.

**Owner's reason:** it is the approach he already uses and understands in his promotions bot, so he knows how every number is defined, and the numbers stay visible to reviewers on the documentation site.

## Considered Options
- A ready-made GitHub Marketplace action (almost no code, but third-party code runs with the repository token and its notion of deployment may differ).
- One shared script for all his projects in a separate tools repository (one codebase, but one more repository to maintain).
