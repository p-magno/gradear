# 0004. Schedule generation runs on the student's device

- **Date:** 2026-12-12
- **Status:** Accepted

Schedules are generated and scored in the browser, in a Web Worker: backtracking that abandons a branch as soon as it becomes impossible, time clashes checked with bit masks, keeping the best N schedules. Graduation planning (v2) will run on a server, so the system is hybrid.

**Owner's reason:** the transcript never leaves the student's device, hosting stays free even at national scale, and the app works offline; a server is used only where the problem is too large for a phone. The bit-mask clash check comes from QuACS (MIT).

## Considered Options
- Everything on a server with a constraint solver (OR-Tools CP-SAT): heavier problems become easy, but cost grows with users and student data passes through the server.
