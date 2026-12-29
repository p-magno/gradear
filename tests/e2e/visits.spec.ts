import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type IncomingMessage, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  type BrowserContext,
  chromium,
  expect,
  type Page,
  test,
} from "@playwright/test";

const OLD_WORKER = readFileSync("tests/fixtures/sw-before-240.js", "utf8");
const HASHED = "/_next/static/";

// The full browser also asks for the manifest and its icon, as a phone does.
const PHONE = {
  channel: "chromium",
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
  deviceScaleFactor: 2,
};

interface Release {
  build: string;
  collectedAt: string;
  oldWorker?: boolean;
}

/**
 * The built site behind a server that writes down every request that arrives, sends the cache
 * headers Vercel sends and can publish another release.
 */
class CountedSite {
  asked: string[] = [];
  release: Release = { build: "v1", collectedAt: "2031-01-01" };
  private readonly server: Server;

  constructor(private readonly upstream: string) {
    this.server = createServer(async (request, response) => {
      const { pathname } = new URL(request.url ?? "/", upstream);
      this.asked.push(pathname);
      if (request.method !== "GET") {
        response.writeHead(204).end();
        return;
      }
      const { status, headers, body } = await this.answer(request, pathname);
      const etag = `"${createHash("sha256").update(body).digest("hex")}"`;
      const same = request.headers["if-none-match"] === etag;
      response.writeHead(same ? 304 : status, { ...headers, etag });
      response.end(same ? undefined : body);
    });
  }

  async open() {
    await new Promise<void>((done) => this.server.listen(0, done));
  }

  close() {
    this.server.closeAllConnections();
    this.server.close();
  }

  get url() {
    return `http://localhost:${(this.server.address() as AddressInfo).port}/`;
  }

  private async answer(request: IncomingMessage, pathname: string) {
    const { build, oldWorker } = this.release;
    const script = { "content-type": "application/javascript" };
    if (oldWorker && pathname === "/sw-version.js") {
      const body = Buffer.from(`self.GRADEAR_BUILD = "${build}";\n`);
      return { status: 200, headers: script, body };
    }
    const answer = await fetch(new URL(request.url ?? "/", this.upstream));
    const bytes = Buffer.from(await answer.arrayBuffer());
    return {
      status: answer.status,
      headers: {
        "content-type": answer.headers.get("content-type") ?? "",
        vary: answer.headers.get("vary") ?? "",
        "cache-control": this.cacheControl(pathname),
      },
      body: this.published(pathname, bytes),
    };
  }

  private cacheControl(pathname: string) {
    if (!pathname.startsWith(HASHED)) {
      return "public, max-age=0, must-revalidate";
    }
    return "public, max-age=31536000, immutable";
  }

  private published(pathname: string, bytes: Buffer): Buffer {
    const { build, collectedAt, oldWorker } = this.release;
    const text = String(bytes);
    if (pathname === "/") return Buffer.from(`${text}<!-- ${build} -->`);
    if (pathname === "/data/term.json") {
      const data = JSON.parse(text);
      data.offering.collectedAt = collectedAt;
      return Buffer.from(JSON.stringify(data));
    }
    if (pathname !== "/sw.js") return bytes;
    const name = `GRADEAR_BUILD = "${build}"`;
    return Buffer.from(
      oldWorker ? OLD_WORKER : text.replace(/GRADEAR_BUILD = "[^"]*"/, name),
    );
  }
}

let site: CountedSite;
let profile: string;
let browser: BrowserContext | undefined;
test.setTimeout(120_000);
test.beforeEach(async ({ baseURL }) => {
  site = new CountedSite(baseURL ?? "");
  await site.open();
  profile = mkdtempSync(join(tmpdir(), "gradear-visits-"));
});
test.afterEach(async () => {
  await browser?.close();
  browser = undefined;
  site.close();
  rmSync(profile, { recursive: true, force: true });
});

/** The only build kept, once the planner of that build is ready to work offline. */
const keptBuild = (page: Page) =>
  page.evaluate(async () => {
    const builds = (await caches.keys()).filter((n) =>
      n.startsWith("gradear-"),
    );
    const [cacheName] = builds;
    const shell = await (await caches.match("/", { cacheName }))?.text();
    const warmed = await caches.match("/sw-warmed", { cacheName });
    return {
      builds,
      page: shell?.match(/<!-- (\w+) -->$/)?.[1],
      planner: !!warmed,
    };
  });

/**
 * Opens the browser again, as on another day, and answers what arrived at the server. While the
 * browser stays open it may put off the search for a new worker.
 */
async function visit({ forgotCache = false } = {}) {
  const { build } = site.release;
  await browser?.close();
  if (forgotCache) {
    rmSync(join(profile, "Default", "Cache"), { recursive: true });
  }
  site.asked = [];
  browser = await chromium.launchPersistentContext(profile, PHONE);
  const page = await browser.newPage();
  await page.goto(site.url);
  await expect
    .poll(() => keptBuild(page), { timeout: 20_000 })
    .toEqual({ builds: [`gradear-${build}`], page: build, planner: true });
  let seen = -1;
  while (seen !== site.asked.length) {
    seen = site.asked.length;
    await page.waitForTimeout(2500);
  }
  return { context: browser, page, asked: [...site.asked] };
}

const times = (asked: string[], path: string) =>
  asked.filter((one) => one === path).length;
const hashed = (asked: string[]) =>
  asked.filter((path) => path.startsWith(HASHED));

/** The date of the sections as the page reads them. */
const dataOf = (page: Page) =>
  page.evaluate(async () => {
    const data = await (await fetch("/data/term.json")).json();
    return data.offering.collectedAt;
  });

async function plansOffline(context: BrowserContext, page: Page, day: string) {
  await context.setOffline(true);
  await page.goto(`${site.url}#s=disciplinas`);
  await page.reload();
  await expect(
    page.getByText(`Sem internet: usando as turmas de ${day}`),
  ).toBeVisible();
  await page.getByRole("searchbox").fill("FGA0157");
  await page.getByRole("button", { name: /^FGA0157/ }).click();
  await expect(page.getByText(/grades? possíve/)).toBeVisible();
  await context.setOffline(false);
}

test("no file with a hash is asked for twice, and in time only what can change is", async () => {
  const first = (await visit()).asked;
  console.log(`first visit: ${first.length} requests`);
  expect(hashed(first)).toEqual([...new Set(hashed(first))]);
  // The page itself and, as it may have come from another page, once more by the install.
  expect(times(first, "/")).toBe(2);
  expect(times(first, "/data/term.json")).toBe(2);

  // The pictures of the first visit came before the worker, which keeps them now.
  // Includes /data/changes.json (ADR 0064), fetched alongside /data/term.json.
  const second = (await visit()).asked;
  console.log(`second visit: ${second.length} requests`, second);
  expect(hashed(second)).toEqual([]);
  expect(second.length).toBeLessThanOrEqual(8);

  const third = (await visit()).asked;
  console.log(`third visit: ${third.length} requests`, third);
  expect(third.toSorted()).toEqual([
    "/",
    "/data/changes.json",
    "/data/term.json",
    "/manifest.webmanifest",
    "/sw.js",
  ]);
});

test("a phone that dropped its cache does not download the files again", async () => {
  await visit();
  const { asked } = await visit({ forgotCache: true });
  console.log(`second visit without the browser cache: ${asked.length}`);
  expect(hashed(asked)).toEqual([]);
});

test("a new release shows its data at once, works offline and can be taken back", async () => {
  await visit();

  site.release = { build: "v2", collectedAt: "2031-01-02" };
  const updated = await visit();
  console.log(`visit that updates: ${updated.asked.length} requests`);
  expect(hashed(updated.asked)).toEqual([]);
  expect(await dataOf(updated.page)).toBe("2031-01-02");
  await plansOffline(updated.context, updated.page, "02/01/2031");

  site.release = { build: "v1", collectedAt: "2031-01-01" };
  const back = await visit();
  expect(await dataOf(back.page)).toBe("2031-01-01");
  await plansOffline(back.context, back.page, "01/01/2031");
});

test("a phone with the worker of before moves to the new one, and back", async () => {
  site.release = { build: "v1", collectedAt: "2031-01-01", oldWorker: true };
  const before = await visit();
  console.log(`first visit, old worker: ${before.asked.length} requests`);

  site.release = { build: "v2", collectedAt: "2031-01-02" };
  const updated = await visit();
  console.log(`visit that leaves the old worker: ${updated.asked.length}`);
  expect(await dataOf(updated.page)).toBe("2031-01-02");
  await plansOffline(updated.context, updated.page, "02/01/2031");

  site.release = { build: "v3", collectedAt: "2031-01-03", oldWorker: true };
  const back = await visit();
  expect(await dataOf(back.page)).toBe("2031-01-03");
  await plansOffline(back.context, back.page, "03/01/2031");
});
