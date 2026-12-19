import { writeFileSync } from "node:fs";

// Names the service worker's cache after the build, so a new build starts a new cache and the
// old one is dropped when the new worker takes over (public/sw.js imports this file).
const commit = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA;
const id = `${commit?.slice(0, 12) ?? "local"}-${Date.now().toString(36)}`;
writeFileSync("public/sw-version.js", `self.GRADEAR_BUILD = "${id}";\n`);
