# 0023. SonarQube Cloud token also a Dependabot secret

- **Date:** 2026-12-13
- **Status:** Accepted
- **Decides:** #53

GitHub gives Dependabot pull requests only the Dependabot secrets, so the `SONAR_TOKEN` Actions secret never reached them and their SonarQube Cloud scan did not run. The same `SONAR_TOKEN` is now also a Dependabot secret, registered by the owner himself. The CI step that skipped the scan when the token was missing becomes a failure: the `SonarQube Cloud` job is never green without an analysis, and a Dependabot pull request stays red until the secret exists.

The SonarQube Cloud job only checks out the code, downloads the coverage report and runs the scan; it installs no dependency, so a dependency update does not run code next to the token.

**Owner's reason:** the CI stays the same and Dependabot pull requests follow the same path as his own, through the same required SonarQube Cloud check (ADR 0015). A green SonarQube Cloud check always means the code was analysed.

## Considered Options
- An empty commit on each Dependabot branch so the CI runs with the Actions secrets (manual every time, and Dependabot stops rebasing that pull request).
- A second workflow started by `workflow_run` that scans Dependabot pull requests with the token (keeps the token away from the pull request's code, but adds a workflow that is easy to get wrong).
- Merging Dependabot pull requests without SonarQube Cloud through the owner's bypass (an exception to the required gate).
