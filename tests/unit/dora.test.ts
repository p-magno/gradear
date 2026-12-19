import { describe, expect, it } from "vitest";
import {
  compute,
  durationText,
  isRevert,
  nextLink,
  render,
  type Bug,
  type Deployment,
  type PullRequest,
  type Revert,
} from "../../scripts/dora/metrics";

const at = (iso: string) => new Date(`${iso}Z`);
const HOUR = 3_600_000;
const NOW = at("2027-02-01T00:00:00");

const deployment = (
  id: number,
  commit: string,
  deployed: string,
): Deployment => ({
  id,
  commitAt: at(commit),
  deployedAt: at(deployed),
});
const pull = (number: number, first: string, merged: string): PullRequest => ({
  number,
  firstCommitAt: at(first),
  mergedAt: at(merged),
});

describe("compute", () => {
  it("has no number to report without a production deployment", () => {
    const pulls = [pull(1, "2027-01-01T00:00:00", "2027-01-02T00:00:00")];
    const report = compute([], pulls, [], [], NOW);
    expect(report.deployments).toEqual([]);
    expect(report.unreleasedChanges).toBe(1);
    expect(report.leadTimeMedianMs).toBeNull();
    expect(report.changeFailureRate).toBeNull();
    expect(report.timeToRestoreMedianMs).toBeNull();
  });

  it("counts deployments per calendar month in UTC", () => {
    const deployments = [
      deployment(1, "2027-01-05T10:00:00", "2027-01-05T11:00:00"),
      deployment(2, "2027-01-20T10:00:00", "2027-01-20T11:00:00"),
      deployment(3, "2027-01-31T23:00:00", "2027-02-01T00:30:00"),
    ];
    const report = compute(deployments, [], [], [], at("2027-02-10T00:00:00"));
    expect(report.deploymentsPerMonth).toEqual({ "2027-01": 2, "2027-02": 1 });
  });

  it("gives each merged change to the first deployment that came after its merge", () => {
    const deployments = [
      deployment(1, "2027-01-03T00:00:00", "2027-01-03T01:00:00"),
      deployment(2, "2027-01-10T00:00:00", "2027-01-10T01:00:00"),
    ];
    const pulls = [
      pull(1, "2027-01-01T00:00:00", "2027-01-02T00:00:00"),
      pull(2, "2027-01-08T00:00:00", "2027-01-09T00:00:00"),
      pull(3, "2027-01-12T00:00:00", "2027-01-13T00:00:00"),
    ];
    const report = compute(deployments, pulls, [], [], NOW);
    expect(report.deployments.map((d) => d.changes)).toEqual([1, 1]);
    expect(report.unreleasedChanges).toBe(1);
    expect(report.deployments[0].leadTimesMs).toEqual([49 * HOUR]);
    expect(report.deployments[1].leadTimesMs).toEqual([49 * HOUR]);
    expect(report.leadTimeMedianMs).toBe(49 * HOUR);
    expect(report.leadTimeP90Ms).toBe(49 * HOUR);
  });

  it("uses the nearest rank for the 90th percentile", () => {
    const deployments = [
      deployment(1, "2027-01-30T00:00:00", "2027-01-30T00:00:00"),
    ];
    const pulls = Array.from({ length: 10 }, (_, i) =>
      pull(
        i + 1,
        `2027-01-29T${String(i).padStart(2, "0")}:00:00`,
        "2027-01-29T23:00:00",
      ),
    );
    const report = compute(deployments, pulls, [], [], NOW);
    expect(report.leadTimeP90Ms).toBe(23 * HOUR);
    expect(report.leadTimeMedianMs).toBe(19.5 * HOUR);
  });

  it("fails a deployment on a bug opened or a revert landed while it was the latest", () => {
    const deployments = [
      deployment(1, "2027-01-01T00:00:00", "2027-01-01T00:00:00"),
      deployment(2, "2027-01-10T00:00:00", "2027-01-10T00:00:00"),
      deployment(3, "2027-01-20T00:00:00", "2027-01-20T00:00:00"),
    ];
    const bugs: Bug[] = [
      {
        number: 7,
        openedAt: at("2027-01-02T00:00:00"),
        closedAt: at("2027-01-02T06:00:00"),
      },
    ];
    const reverts: Revert[] = [
      { sha: "abc1234", at: at("2027-01-10T02:00:00") },
    ];
    const report = compute(deployments, [], bugs, reverts, NOW);
    expect(report.deployments.map((d) => d.failed)).toEqual([
      true,
      true,
      false,
    ]);
    expect(report.changeFailureRate).toBeCloseTo(2 / 3);
    expect(report.timeToRestoreMedianMs).toBe(4 * HOUR);
  });

  it("counts an open bug as a failure not yet restored", () => {
    const deployments = [
      deployment(1, "2027-01-01T00:00:00", "2027-01-01T00:00:00"),
    ];
    const bugs: Bug[] = [
      { number: 9, openedAt: at("2027-01-05T00:00:00"), closedAt: null },
    ];
    const report = compute(deployments, [], bugs, [], NOW);
    expect(report.deployments[0].failed).toBe(true);
    expect(report.deployments[0].openFailures).toBe(1);
    expect(report.timeToRestoreMedianMs).toBeNull();
  });

  it("ignores a bug opened before the first deployment", () => {
    const deployments = [
      deployment(1, "2027-01-10T00:00:00", "2027-01-10T00:00:00"),
    ];
    const bugs: Bug[] = [
      { number: 1, openedAt: at("2027-01-05T00:00:00"), closedAt: null },
    ];
    expect(compute(deployments, [], bugs, [], NOW).changeFailureRate).toBe(0);
  });
});

describe("render", () => {
  it("says there are no production deployments yet instead of inventing a number", () => {
    const pulls = [pull(1, "2027-01-01T00:00:00", "2027-01-02T00:00:00")];
    const text = render(compute([], pulls, [], [], NOW));
    expect(text).toContain("No production deployments yet");
    expect(text).toContain("1 merged change");
    expect(text).not.toContain("| Metric |");
  });

  it("shows the four metrics once there is a deployment", () => {
    const deployments = [
      deployment(1, "2027-01-03T00:00:00", "2027-01-03T01:00:00"),
    ];
    const pulls = [pull(1, "2027-01-01T00:00:00", "2027-01-02T00:00:00")];
    const text = render(compute(deployments, pulls, [], [], NOW));
    expect(text).toContain("| Deployment frequency | 1 deployment");
    expect(text).toContain("median 2d 1h");
    expect(text).toContain("| Change failure rate | 0% (0 of 1 deployment)");
    expect(text).toContain("| Time to restore | none to report");
  });
});

describe("helpers", () => {
  it("writes durations in days and hours, or hours and minutes", () => {
    expect(durationText(2 * 24 * HOUR + 3 * HOUR)).toBe("2d 3h");
    expect(durationText(5 * HOUR)).toBe("5h 0m");
    expect(durationText(90 * 60_000)).toBe("1h 30m");
  });

  it("finds the next page in a Link header", () => {
    const header =
      '<https://api.github.com/x?page=2>; rel="next", <https://api.github.com/x?page=9>; rel="last"';
    expect(nextLink(header)).toBe("https://api.github.com/x?page=2");
    expect(
      nextLink('<https://api.github.com/x?page=1>; rel="prev"'),
    ).toBeNull();
    expect(nextLink(null)).toBeNull();
  });

  it("recognises revert commits by their first line", () => {
    expect(isRevert('Revert "feat: add x (#1)"\n\nThis reverts')).toBe(true);
    expect(isRevert("revert: undo the x")).toBe(true);
    expect(isRevert("revert(engine): undo")).toBe(true);
    expect(isRevert("feat: revert the toggle label")).toBe(false);
    expect(isRevert("")).toBe(false);
  });
});
