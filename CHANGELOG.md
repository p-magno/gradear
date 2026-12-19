# Changelog

All notable changes to **Gradear** are documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Reader of UnB's meeting-time codes (`24T23`, `35M5 35T1`) that refuses a code it does not
  know, and a time-clash check with one bit mask per weekday (#11).
