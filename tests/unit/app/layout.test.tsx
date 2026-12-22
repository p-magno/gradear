import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/font/google", () => ({
  IBM_Plex_Sans: () => ({ variable: "ibm-plex-sans" }),
  Jersey_10: () => ({ variable: "jersey-10" }),
}));

const { default: RootLayout, metadata } =
  await import("../../../src/app/layout");
const { SITE_DESCRIPTION, SITE_NAME } = await import("../../../src/app/site");

describe("RootLayout", () => {
  it("renders the page in Brazilian Portuguese with the font", () => {
    const html = renderToStaticMarkup(
      <RootLayout>
        <p>conteúdo</p>
      </RootLayout>,
    );
    expect(html).toContain('<html lang="pt-BR"');
    expect(html).toContain("ibm-plex-sans");
    expect(html).toContain("jersey-10");
    expect(html).toContain("<p>conteúdo</p>");
    expect(html).toContain("dataset.scene");
  });

  it("uses the site name as the title and the site description", () => {
    expect(metadata.title).toBe(SITE_NAME);
    expect(metadata.description).toBe(SITE_DESCRIPTION);
  });
});
