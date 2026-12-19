# Security policy

## Supported versions

Gradear is in pre-release development (v0.1 in progress). Security fixes are applied directly to `main`.

| Version                | Supported |
| ---------------------- | --------- |
| `main` (pre-release)   | Yes       |
| Earlier snapshots      | No        |

## Reporting a vulnerability

**Please do not report vulnerabilities in public issues, discussions or pull requests.**

Use GitHub private vulnerability reporting: open the repository's **Security** tab and choose **Report a vulnerability**
(`https://github.com/p-magno/gradear/security/advisories/new`). Only the maintainer sees the report, and the conversation
stays inside the advisory.

### What to include

- What the vulnerability is and what it could allow.
- The steps to reproduce it, or a proof of concept.
- The commit or version you tested.
- A suggested fix, if you have one.

Please do not include real credentials or other people's personal data in a report.

### What to expect

- An acknowledgement within 5 business days.
- Updates in the advisory thread while the report is triaged and fixed.
- Coordinated disclosure: the details are published after a fix is merged, together with the reporter.

## Scope

In scope: the code and configuration in this repository, secrets or personal data exposed in it, and known vulnerabilities
in its dependencies (checked by `npm audit` in every pull request and by Dependabot).

Out of scope: the University of Brasilia systems that Gradear reads (SIGAA, UnDb), Vercel and other third-party services,
and denial-of-service against them.

## Security by design

- No accounts in v1 ([ADR 0012](docs/adr/0012-no-accounts-in-v1.md)): there is no login or stored credential to steal.
- The transcript is parsed in the browser ([ADR 0009](docs/adr/0009-transcript-parsed-in-the-browser.md)) and schedule
  generation runs on the device ([ADR 0004](docs/adr/0004-schedule-generation-runs-on-the-device.md)), so personal data does
  not reach a server.
- Published data lives in a private repository ([ADR 0016](docs/adr/0016-published-data-in-a-private-repository.md)).
- Dependencies are audited in CI and by Dependabot ([ADR 0015](docs/adr/0015-quality-pipeline-tools.md)).
