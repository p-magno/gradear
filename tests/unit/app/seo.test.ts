import { readFileSync } from "node:fs";
import type { Metadata } from "next";
import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  IBM_Plex_Sans: () => ({ variable: "ibm-plex-sans" }),
  Jersey_10: () => ({ variable: "jersey-10" }),
}));

const { default: robots } = await import("../../../src/app/robots");
const { default: sitemap } = await import("../../../src/app/sitemap");
const { metadata: homeMetadata } = await import("../../../src/app/layout");
const { metadata: rateMetadata } =
  await import("../../../src/app/avaliar/page");
const { metadata: opinionsMetadata } =
  await import("../../../src/app/opinioes/page");
const { metadata: privacyMetadata } =
  await import("../../../src/app/privacidade/page");
const { OG_IMAGE_PATH, SITE_NAME, SITE_URL } =
  await import("../../../src/app/site");

const PAGES: ReadonlyArray<{ path: string; metadata: Metadata }> = [
  { path: "/", metadata: homeMetadata },
  { path: "/avaliar", metadata: rateMetadata },
  { path: "/opinioes", metadata: opinionsMetadata },
  { path: "/privacidade", metadata: privacyMetadata },
];

describe("robots.txt", () => {
  it("allows crawlers on public pages, blocks /api/ and points to sitemap.xml", () => {
    const config = robots();
    const rules = Array.isArray(config.rules) ? config.rules : [config.rules];
    expect(rules).toContainEqual(
      expect.objectContaining({
        userAgent: "*",
        allow: "/",
        disallow: "/api/",
      }),
    );
    expect(config.sitemap).toBe(`${SITE_URL}/sitemap.xml`);
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("sitemap.xml", () => {
  it("lists the three always-public routes when the questionnaire flag is off", () => {
    vi.stubEnv("NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE", undefined);
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toEqual([
      SITE_URL,
      `${SITE_URL}/opinioes`,
      `${SITE_URL}/privacidade`,
    ]);
    expect(new Set(urls).size).toBe(urls.length);
  });

  it("includes /avaliar when the questionnaire flag is enabled", () => {
    vi.stubEnv("NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE", "1");
    const urls = sitemap().map((entry) => entry.url);
    expect(urls).toEqual([
      SITE_URL,
      `${SITE_URL}/avaliar`,
      `${SITE_URL}/opinioes`,
      `${SITE_URL}/privacidade`,
    ]);
    expect(new Set(urls).size).toBe(urls.length);
  });
});

describe("page metadata and social preview", () => {
  it("gives each public page a unique title and unique description", () => {
    const titles = PAGES.map(({ metadata }) => String(metadata.title ?? ""));
    const descriptions = PAGES.map(({ metadata }) =>
      String(metadata.description ?? ""),
    );

    for (const title of titles) {
      expect(title.length).toBeGreaterThan(SITE_NAME.length);
      expect(title).toContain(SITE_NAME);
    }
    for (const description of descriptions) {
      expect(description.length).toBeGreaterThanOrEqual(80);
      expect(description.length).toBeLessThanOrEqual(165);
    }
    expect(new Set(titles).size).toBe(PAGES.length);
    expect(new Set(descriptions).size).toBe(PAGES.length);
  });

  it("uses the home title and description the owner chose, whole, in the page and the previews", () => {
    const title = "Gradear · A grade da UnB do jeito que você precisa";
    const description =
      "Personalize sua grade na UnB com filtros para escolher os melhores professores pelas avaliações, evitar lacunas entre aulas e priorizar o que importa para você.";

    expect(homeMetadata).toMatchObject({
      title,
      description,
      openGraph: { title, description },
      twitter: { title, description },
    });
  });

  it("sets complete Open Graph and Twitter card metadata on every public page", () => {
    for (const { path, metadata } of PAGES) {
      const og = metadata.openGraph;
      const twitter = metadata.twitter;

      expect(og).toMatchObject({
        type: "website",
        locale: "pt_BR",
        siteName: SITE_NAME,
        title: metadata.title,
        description: metadata.description,
        url: path,
      });

      const ogImages = Array.isArray(og?.images)
        ? og.images
        : og?.images
          ? [og.images]
          : [];
      expect(ogImages).toContainEqual(
        expect.objectContaining({
          url: OG_IMAGE_PATH,
          width: 1200,
          height: 630,
        }),
      );

      expect(twitter).toMatchObject({
        card: "summary_large_image",
        title: metadata.title,
        description: metadata.description,
        images: [OG_IMAGE_PATH],
      });
    }
  });
});

describe("Open Graph preview image", () => {
  it("exists in public/, is a valid 1200x630 PNG and stays lightweight for messengers", () => {
    const file = readFileSync(`public${OG_IMAGE_PATH}`);
    expect(file.subarray(1, 4).toString()).toBe("PNG");
    expect([file.readUInt32BE(16), file.readUInt32BE(20)]).toEqual([1200, 630]);
    expect(file.byteLength).toBeGreaterThan(10_000);
    expect(file.byteLength).toBeLessThan(300_000);
  });
});
