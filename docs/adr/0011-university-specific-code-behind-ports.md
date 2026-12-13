# 0011. University-specific code behind ports

- **Date:** 2026-12-12
- **Status:** Accepted

Everything specific to the University of Brasília (reading SIGAA, the curriculum format, campuses, UnDb) sits behind ports; the schedule engine and the criteria do not know which university a student belongs to. A benchmark of other universities comes after v1.

**Owner's reason:** the goal is a national app; isolating the university-specific parts now costs little and makes each new university an adapter instead of a rewrite.
