// Mutation testing (ADR 0015). One run over all of src; scripts/mutation-gate.mts reads the JSON
// report and enforces the floors per group (70% in src/engine and src/criteria, 50% elsewhere).
/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
const config = {
  testRunner: "vitest",
  plugins: ["@stryker-mutator/vitest-runner"],
  coverageAnalysis: "perTest",
  mutate: [
    "src/**/*.{ts,tsx}",
    // Screens: markup and copy, covered by the render tests and the Playwright end-to-end tests;
    // a mutated class name or text node is noise, not a logic defect.
    "!src/app/**/*.tsx",
    // Next.js wiring files with no logic of their own (they only call src/health.ts, which is mutated).
    "!src/instrumentation*.ts",
    // Each of these files is one function that also runs from its own text, inline before the page
    // appears (SCENE_SCRIPT, OLD_ADDRESS_SCRIPT). The instrumented text calls Stryker helpers that
    // exist only inside the module, so the tests of those scripts cannot run. Their behaviour stays
    // covered by tests/unit/app/theme.test.ts and old-address.test.ts.
    "!src/app/theme.ts",
    "!src/app/old-address.ts",
  ],
  // docs/ links to folders outside itself, which the sandbox copy cannot follow on macOS; no test
  // reads it.
  ignorePatterns: ["docs"],
  reporters: ["clear-text", "json", "html"],
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  htmlReporter: { fileName: "reports/mutation/mutation.html" },
  tempDirName: ".stryker-tmp",
  cleanTempDir: true,
  timeoutMS: 10000,
  ignoreStatic: true,
};

export default config;
