# 0016. Published data live in a private repository

- **Date:** 2026-12-12
- **Status:** Accepted

The data the site shows (offering, curricula, UnDb snapshots, dated spreadsheet copies, themes) live in the private repository `gradear-dados`. The collector on the owner's computer commits them every week, and the Vercel build fetches them with a read-only token.

The build downloads the whole repository as one package, so it costs one request of the GitHub limit and every file comes from the same commit (2026-12-24).

**Owner's reason:** the permissions cover using the data, not republishing the raw files in a public repository, and a repository keeps the history and lets each change be reviewed.

## Considered Options
- Vercel Blob storage (one place, but no history), everything in this public repository (republishes UnDb's and the spreadsheet's data).
