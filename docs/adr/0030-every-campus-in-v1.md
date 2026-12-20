# 0030. Every unit of UnB in v1

- **Date:** 2026-12-19
- **Status:** Accepted
- **Amends:** 0001 (the first version covers the FCTE only)

The public site shows the undergraduate sections of every unit and campus of UnB, not only the ones the FCTE offers. Accounts, graduation planning and support for other degrees stay in v2. Only the sections of the student's campus enter the schedules until another campus is accepted; the default is Gama, and the student can change it.

**Owner's reason:** Calculus 1, Physics 1 and programming belong to other departments, so an FCTE student did not find them even when they are taught at Gama; and the owner wants to see the equivalent courses of other campuses before the 2027.1 enrollment.

The default campus was delegated by the owner on 2026-12-19 and is reversible.

SIGAA's firewall blocks automatic access on purpose. The block is not worked around: the owner searches each unit in his own browser and saves the page (`gradear-dados` ADR 0008). Until a unit is saved, the site says that it is missing.

## Considered Options
- Only the departments that FCTE degrees use (about eight searches; recommended to the owner, who preferred the whole university).
- Only the units of the owner's pending courses (solves one student).
- The whole university in v2, as ADR 0001 had it.
