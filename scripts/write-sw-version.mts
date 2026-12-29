import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";

// Names the service worker's cache after the build, so a new build starts a new cache and the
// old one is dropped when the new worker takes over. The names go inside the worker itself: in a
// file of their own they would cost one more request on every visit.
const commit = process.env.VERCEL_GIT_COMMIT_SHA ?? process.env.GITHUB_SHA;
const id = `${commit?.slice(0, 12) ?? "local"}-${Date.now().toString(36)}`;

// A picture or a sound keeps its address when it changes, so their cache is named after what is in them.
const pictures = createHash("sha256");
for (const folder of ["brand", "icons", "scenery", "sounds"]) {
  for (const name of readdirSync(`public/${folder}`).sort()) {
    pictures.update(name).update(readFileSync(`public/${folder}/${name}`));
  }
}

const worker = readFileSync(new URL("sw.js", import.meta.url), "utf8");
writeFileSync(
  "public/sw.js",
  `self.GRADEAR_BUILD = "${id}";\nself.GRADEAR_PICTURES = "${pictures.digest("hex").slice(0, 12)}";\n${worker}`,
);
