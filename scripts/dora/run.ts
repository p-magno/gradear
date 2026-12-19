// Reads GitHub and writes dora-report.md and dora-report.json in the current directory (fixed paths on purpose),
// plus the Markdown to the run summary when GITHUB_STEP_SUMMARY is set.
// Usage: GITHUB_REPOSITORY=owner/name GITHUB_TOKEN=... node scripts/dora/run.ts
import { appendFileSync, writeFileSync } from "node:fs";
import {
  compute,
  isRevert,
  nextLink,
  render,
  type Bug,
  type Deployment,
  type PullRequest,
  type Revert,
} from "./metrics.ts";

type Item = {
  id: number;
  sha: string;
  number: number;
  state: string;
  created_at: string;
  merged_at: string | null;
  closed_at: string | null;
  pull_request?: unknown;
  commit: {
    message: string;
    committer: { date: string };
    author: { date: string };
  };
};

const API = "https://api.github.com";
const repository = process.env.GITHUB_REPOSITORY?.trim();
if (!repository) throw new Error("set GITHUB_REPOSITORY to owner/name");
const base = `${API}/repos/${repository}`;

async function get(
  url: string,
): Promise<{ body: Item & Item[]; next: string | null }> {
  if (!url.startsWith(`${API}/`))
    throw new Error(`refusing a URL outside the GitHub API: ${url}`);
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "User-Agent": "gradear-dora-metrics",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (process.env.GITHUB_TOKEN)
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok)
    throw new Error(`GitHub answered ${response.status} for ${url}`);
  return {
    body: await response.json(),
    next: nextLink(response.headers.get("link")),
  };
}

async function all(url: string): Promise<Item[]> {
  const items: Item[] = [];
  for (let next: string | null = url; next;) {
    const page = await get(next);
    items.push(...page.body);
    next = page.next;
  }
  return items;
}

async function readDeployments(): Promise<Deployment[]> {
  const found: Deployment[] = [];
  for (const item of await all(
    `${base}/deployments?environment=Production&per_page=100`,
  )) {
    const statuses = (
      await get(`${base}/deployments/${item.id}/statuses?per_page=100`)
    ).body;
    const success = statuses.find((s: Item) => s.state === "success");
    if (!success) continue;
    const commit = (await get(`${base}/commits/${item.sha}`)).body;
    found.push({
      id: item.id,
      commitAt: new Date(commit.commit.committer.date),
      deployedAt: new Date(success.created_at),
    });
  }
  return found;
}

async function readPulls(): Promise<PullRequest[]> {
  const found: PullRequest[] = [];
  for (const item of await all(
    `${base}/pulls?state=closed&base=main&per_page=100`,
  )) {
    if (!item.merged_at) continue;
    const commits = await all(
      `${base}/pulls/${item.number}/commits?per_page=100`,
    );
    const first = Math.min(
      ...commits.map((c) => new Date(c.commit.author.date).getTime()),
    );
    found.push({
      number: item.number,
      firstCommitAt: new Date(first),
      mergedAt: new Date(item.merged_at),
    });
  }
  return found;
}

async function readBugs(): Promise<Bug[]> {
  return (await all(`${base}/issues?state=all&labels=bug&per_page=100`))
    .filter((item) => !item.pull_request)
    .map((item) => ({
      number: item.number,
      openedAt: new Date(item.created_at),
      closedAt: item.closed_at ? new Date(item.closed_at) : null,
    }));
}

async function readReverts(): Promise<Revert[]> {
  return (await all(`${base}/commits?sha=main&per_page=100`))
    .filter((item) => isRevert(item.commit.message))
    .map((item) => ({
      sha: item.sha.slice(0, 7),
      at: new Date(item.commit.committer.date),
    }));
}

const report = compute(
  await readDeployments(),
  await readPulls(),
  await readBugs(),
  await readReverts(),
  new Date(),
);
const markdown = render(report);
writeFileSync("dora-report.md", markdown);
writeFileSync("dora-report.json", `${JSON.stringify(report, null, 2)}\n`);
if (process.env.GITHUB_STEP_SUMMARY)
  appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${markdown}\n`);
console.log(markdown);
