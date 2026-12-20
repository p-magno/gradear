// Draws the app icons from one SVG: the owl of public/brand/owl.svg on the lime of the rail.
// Run by hand when the design changes: node scripts/generate-icons.mts
// It uses the sharp that Next.js already installs; the generated PNGs are committed.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const LIME = "#c6f190";
const owl = (await readFile("public/brand/owl.svg", "utf8"))
  .trim()
  .replace(/^<svg[^>]*>|<\/svg>$/g, "");

/**
 * `side` is the width of the owl in a 512 box. The maskable icon keeps it inside the central 80%
 * circle (half the diagonal below 205) so a round mask never cuts it.
 */
function svg(corner: number, side: number): string {
  const start = (512 - side) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${corner}" fill="${LIME}"/>
  <svg x="${start}" y="${start}" width="${side}" height="${side}" viewBox="0 0 64 64">${owl}</svg>
</svg>`;
}

const files = [
  { name: "icon-192.png", size: 192, svg: svg(96, 380) },
  { name: "icon-512.png", size: 512, svg: svg(112, 380) },
  { name: "icon-maskable-512.png", size: 512, svg: svg(0, 290) },
  { name: "apple-touch-icon.png", size: 180, svg: svg(0, 380) },
];

await mkdir("public/icons", { recursive: true });
for (const { name, size, svg: source } of files) {
  const png = await sharp(Buffer.from(source))
    .resize(size, size)
    .png()
    .toBuffer();
  await writeFile(`public/icons/${name}`, png);
}
await writeFile("public/icons/icon.svg", svg(112, 380));
