import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import manifest from "../../../src/app/manifest";
import { SITE_NAME, SITE_URL } from "../../../src/app/site";

/** The size written in the header of the PNG file that the site serves. */
function sizeOf(src: string) {
  const file = readFileSync(`public${src}`);
  expect(file.subarray(1, 4).toString()).toBe("PNG");
  return `${file.readUInt32BE(16)}x${file.readUInt32BE(20)}`;
}

describe("what lets the phone install the site", () => {
  it("opens as an app of its own, at the root of the site, in Portuguese", () => {
    const app = manifest();
    expect(app).toMatchObject({
      name: SITE_NAME,
      short_name: SITE_NAME,
      lang: "pt-BR",
      display: "standalone",
    });
    expect(app.description).toBeTruthy();
    for (const address of [app.scope, app.start_url]) {
      const { origin, pathname } = new URL(address!, SITE_URL);
      expect([origin, pathname]).toEqual([SITE_URL, "/"]);
    }
  });
  it("has colours for the splash screen and the system bar", () => {
    const app = manifest();
    expect(app.background_color).toMatch(/^#[0-9a-f]{6}$/i);
    expect(app.theme_color).toMatch(/^#[0-9a-f]{6}$/i);
  });
  it("declares icons that exist, with the size and type of the file", () => {
    const app = manifest();
    for (const icon of app.icons!) {
      expect(icon.type).toBe("image/png");
      expect(sizeOf(icon.src)).toBe(icon.sizes);
    }
  });
  it("has the icons an install asks for: 192, 512 and one that can be masked", () => {
    const app = manifest();
    const sizes = (purpose: string) =>
      app
        .icons!.filter((icon) => (icon.purpose ?? "any") === purpose)
        .map((icon) => icon.sizes);
    expect(sizes("any")).toEqual(
      expect.arrayContaining(["192x192", "512x512"]),
    );
    expect(sizes("maskable")).toContain("512x512");
  });
});
