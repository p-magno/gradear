// The four DORA metrics as pure functions (ADR 0017). Tooling, outside sonar.sources.
//
// - Deployment frequency: a deployment is a successful production deployment of the site on Vercel (ADR 0013),
//   as GitHub records it; counted per calendar month (UTC).
// - Lead time for changes: a merged pull request belongs to the first deployment whose commit is not older than
//   its merge; the lead time runs from its first commit to that deployment.
// - Change failure rate: a deployment failed when, while it was the latest one, a `bug` issue was opened or a
//   revert commit landed on main (a fix or a revert was needed).
// - Time to restore: for each failure, a bug from opened to closed, or a revert from the deployment to the revert.

export type Deployment = { id: number; commitAt: Date; deployedAt: Date };
export type PullRequest = {
  number: number;
  firstCommitAt: Date;
  mergedAt: Date;
};
export type Bug = { number: number; openedAt: Date; closedAt: Date | null };
export type Revert = { sha: string; at: Date };

export type DeploymentStats = {
  id: number;
  deployedAt: Date;
  changes: number;
  leadTimesMs: number[];
  failed: boolean;
  restoreTimesMs: number[];
  openFailures: number;
};

export type Report = {
  generatedAt: Date;
  deployments: DeploymentStats[];
  deploymentsPerMonth: Record<string, number>;
  unreleasedChanges: number;
  leadTimeMedianMs: number | null;
  leadTimeP90Ms: number | null;
  changeFailureRate: number | null;
  timeToRestoreMedianMs: number | null;
};

function median(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function nearestRank(values: number[], share: number): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.max(1, Math.ceil(share * sorted.length)) - 1];
}

export function compute(
  deployments: Deployment[],
  pulls: PullRequest[],
  bugs: Bug[],
  reverts: Revert[],
  now: Date,
): Report {
  const byCommit = [...deployments].sort(
    (a, b) => a.commitAt.getTime() - b.commitAt.getTime(),
  );
  const byTime = [...deployments].sort(
    (a, b) => a.deployedAt.getTime() - b.deployedAt.getTime(),
  );
  const windowEnd = new Map(
    byTime.map((d, i) => [d.id, byTime[i + 1]?.deployedAt ?? now]),
  );

  const stats: DeploymentStats[] = [];
  let previous: Date | null = null;
  for (const deployment of byCommit) {
    const before = previous;
    const included = pulls.filter(
      (p) =>
        p.mergedAt <= deployment.commitAt &&
        (before === null || p.mergedAt > before),
    );
    previous = deployment.commitAt;
    const end = windowEnd.get(deployment.id) as Date;
    const inWindow = (date: Date) =>
      date >= deployment.deployedAt && date < end;
    const foundBugs = bugs.filter((b) => inWindow(b.openedAt));
    const undone = reverts.filter((r) => inWindow(r.at));
    const restoreTimesMs = [
      ...foundBugs.flatMap((b) =>
        b.closedAt ? [b.closedAt.getTime() - b.openedAt.getTime()] : [],
      ),
      ...undone.map((r) => r.at.getTime() - deployment.deployedAt.getTime()),
    ];
    stats.push({
      id: deployment.id,
      deployedAt: deployment.deployedAt,
      changes: included.length,
      leadTimesMs: included.map(
        (p) => deployment.deployedAt.getTime() - p.firstCommitAt.getTime(),
      ),
      failed: foundBugs.length + undone.length > 0,
      restoreTimesMs,
      openFailures: foundBugs.filter((b) => b.closedAt === null).length,
    });
  }

  const lastCommit = byCommit.at(-1)?.commitAt ?? null;
  const leads = stats.flatMap((s) => s.leadTimesMs);
  const perMonth: Record<string, number> = {};
  for (const d of [...byTime]) {
    const month = d.deployedAt.toISOString().slice(0, 7);
    perMonth[month] = (perMonth[month] ?? 0) + 1;
  }
  return {
    generatedAt: now,
    deployments: stats,
    deploymentsPerMonth: perMonth,
    unreleasedChanges: pulls.filter(
      (p) => lastCommit === null || p.mergedAt > lastCommit,
    ).length,
    leadTimeMedianMs: median(leads),
    leadTimeP90Ms: nearestRank(leads, 0.9),
    changeFailureRate:
      stats.length === 0
        ? null
        : stats.filter((s) => s.failed).length / stats.length,
    timeToRestoreMedianMs: median(stats.flatMap((s) => s.restoreTimesMs)),
  };
}

export function durationText(ms: number): string {
  const minutes = Math.floor(ms / 60_000);
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  return days > 0 ? `${days}d ${hours}h` : `${hours}h ${minutes % 60}m`;
}

const count = (n: number, noun: string) => `${n} ${noun}${n === 1 ? "" : "s"}`;
const orDash = (ms: number | null) => (ms === null ? "-" : durationText(ms));

const DEFINITIONS = `## How each metric is computed

- **Deployment frequency:** a deployment is a successful production deployment of the site on Vercel, as GitHub
  records it (ADR 0017), counted per calendar month (UTC).
- **Lead time for changes:** each merged pull request belongs to the first deployment whose commit is not older than
  its merge; the lead time runs from its first commit to that deployment. Median and 90th percentile (nearest rank).
- **Change failure rate:** a deployment failed when, while it was the latest one, a \`bug\` issue was opened or a
  revert commit landed on \`main\`.
- **Time to restore:** a bug from opened to closed, or a revert from the deployment to the revert. Open bugs are
  failures not yet restored.
`;

export function render(report: Report): string {
  const when = report.generatedAt.toISOString().slice(0, 16).replace("T", " ");
  const head = [
    "# DORA metrics",
    "",
    `Computed from GitHub on ${when} UTC (ADR 0017).`,
    "",
  ];
  if (report.deployments.length === 0) {
    return [
      ...head,
      `No production deployments yet; ${count(report.unreleasedChanges, "merged change")} waiting for the first one.`,
      "",
      DEFINITIONS,
    ].join("\n");
  }
  const total = report.deployments.length;
  const failed = report.deployments.filter((s) => s.failed).length;
  const leads = report.deployments.reduce(
    (n, s) => n + s.leadTimesMs.length,
    0,
  );
  const restored = report.deployments.reduce(
    (n, s) => n + s.restoreTimesMs.length,
    0,
  );
  const stillOpen = report.deployments.reduce((n, s) => n + s.openFailures, 0);
  const restoreCell =
    restored === 0 && stillOpen === 0
      ? "none to report"
      : `median ${orDash(report.timeToRestoreMedianMs)} over ${restored} restorations (${stillOpen} still open)`;
  return [
    ...head,
    "| Metric | Value |",
    "| --- | --- |",
    `| Deployment frequency | ${count(total, "deployment")} (per month below) |`,
    `| Lead time for changes | median ${orDash(report.leadTimeMedianMs)}, 90th percentile ${orDash(report.leadTimeP90Ms)}, over ${count(leads, "change")} |`,
    `| Change failure rate | ${Math.round((report.changeFailureRate ?? 0) * 100)}% (${failed} of ${count(total, "deployment")}) |`,
    `| Time to restore | ${restoreCell} |`,
    "",
    "## Deployments per month",
    "",
    "| Month | Deployments |",
    "| --- | --- |",
    ...Object.entries(report.deploymentsPerMonth).map(
      ([m, n]) => `| ${m} | ${n} |`,
    ),
    "",
    `Changes merged after the last deployment: ${report.unreleasedChanges}.`,
    "",
    DEFINITIONS,
  ].join("\n");
}

export function nextLink(header: string | null): string | null {
  for (const part of (header ?? "").split(",")) {
    const [target, rel] = part.split(";").map((s) => s.trim());
    if (rel === 'rel="next"') return target.replace(/^<|>$/g, "");
  }
  return null;
}

export function isRevert(message: string): boolean {
  const first = message.split("\n")[0];
  return (
    first.startsWith('Revert "') ||
    first.startsWith("revert:") ||
    first.startsWith("revert(")
  );
}
