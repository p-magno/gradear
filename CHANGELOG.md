# Changelog

All notable changes to **Gradear** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Real 2027.1 offering on the public site: 133 courses and 229 sections, every one compared with SIGAA's page (#31, ADR 0028).
- Side navigation on computers and tabs on phones, with the score always in view (#2).
- Installable app that opens offline with the last term data (#29).
- Start the priority list with a profile quiz and refine it by choosing between two schedules (#26, #27).
- System design page: today's architecture, enrollment day, the first bottlenecks and what v2 adds.
- Privacy page, a footer on every page and a public issue form to ask for corrections (#28, ADR 0029).
- Professor ratings kept off the public site until `GRADEAR_PUBLISH_REVIEWS` is turned on (ADR 0028).
- Production on Vercel at <https://gradear.vercel.app>, a preview for every pull request and the uptime check turned on (#30).

## [0.1.0] - 2026-12-19

### Added

- Reader of UnB's meeting-time codes (`24T23`, `35M5 35T1`) that refuses a code it does not
  know, and a time-clash check with one bit mask per weekday (#11).
- Hard constraints: campus travel, credits, prerequisites and courses already passed (#12).
- Schedule generator that tries every possibility and keeps the best ones (#13).
- Twelve criteria, each with a value and a sentence in Portuguese (#15, ADR 0026).
- Score from 0 to 100 with its breakdown, from a priority list or from points (#16).
- Reader of the UnB transcript PDF on the student's own device (#17, ADR 0009).
- Documentation site, security policy and true badges (#9).
- Weekly mutation testing with a floor per group (#7) and monthly DORA metrics (#10).
- Background search in a Web Worker, cancelled by the next one (#14).
- Offering read from `gradear-dados` at build time, or an invented sample without a token (#24, ADR 0016).
- First screen: pick courses, see the best schedules and where each score comes from (#19).
- Official design system and its tokens (#2, ADR 0027).
- Weekly calendar with an equivalent table, and slots to avoid marked on it (#20).
- Professor ratings from UnDb next to each section and in the score, with the number of reviews (#25, ADR 0010).
- Priority list that changes the score at once, preferred shift, pinned sections, favourites and an address that carries every choice (#22).
- Transcript read on the device: courses already passed leave the schedules, and the pending mandatory ones with a section can be added at once (#18).
- Open schedule exported to a calendar file and to a picture, and the required course to let go when nothing fits (#23).
- Two or three schedules compared side by side, with the differences marked (#21).

[Unreleased]: https://github.com/p-magno/gradear/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/p-magno/gradear/releases/tag/v0.1.0
