# 0028. Real offering on the public site, ratings after the privacy page

- **Date:** 2026-12-19
- **Status:** Accepted
- **Relates to:** ADR 0010, ADR 0016

The public site shows the real offering as soon as the build has `GRADEAR_DATA_TOKEN`. Professor ratings are published only when the Vercel variable `GRADEAR_PUBLISH_REVIEWS` is `1`, which is turned on after the privacy page and the correction channel are live. While it is off, the build leaves the ratings out of the public file, the screen shows no review line and the rating criterion waits for data.

**Owner's reason:** the sections, hours and professors already are public in SIGAA; ratings are opinions about people, and ADR 0010 asks for a correction channel next to them, so they wait for it. Chosen on 2026-12-19.

## Considered Options
- Everything real at once (what becomes public can be copied and does not come back).
- The invented sample until the privacy page is live (safer, but the owner would not use the real site meanwhile).
