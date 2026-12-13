# 0009. Transcript parsed in the browser

- **Date:** 2026-12-12
- **Status:** Accepted

What is still pending comes from the student's transcript PDF, parsed in the browser and never uploaded; typing the passed courses by hand is the alternative. The parser is written from scratch in TypeScript, using the NoFluxo, Integralizei_UnB and MonitoraUnB parsers as references. Tests in this repository use invented transcripts only.

**Owner's reason:** the transcript is personal data and SIGAA credentials must never be asked for; reading the file on the device avoids both.
