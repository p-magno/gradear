// Draws the app icons from one SVG (the letter G on the accent colour of docs/DESIGN-SYSTEM.md).
// Run by hand when the design changes: node scripts/generate-icons.mts
// It uses the sharp that Next.js already installs; the generated PNGs are committed.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const ACCENT = "#1f6feb";
const ON_ACCENT = "#ffffff";

/** `scale` shrinks the G towards the centre so a mask can crop the corners (maskable safe zone). */
function svg(corner: number, scale: number): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${corner}" fill="${ACCENT}"/>
  <path transform="translate(256 256) scale(${scale}) translate(-256 -256)"
    d="M347.9 178.9 A120 120 0 1 0 376 256 L256 256"
    fill="none" stroke="${ON_ACCENT}" stroke-width="56" stroke-linejoin="round"/>
</svg>`;
}

const files = [
  { name: "icon-192.png", size: 192, svg: svg(96, 1) },
  { name: "icon-512.png", size: 512, svg: svg(112, 1) },
  { name: "icon-maskable-512.png", size: 512, svg: svg(0, 0.8) },
  { name: "apple-touch-icon.png", size: 180, svg: svg(0, 0.9) },
];

await mkdir("public/icons", { recursive: true });
for (const { name, size, svg: source } of files) {
  const png = await sharp(Buffer.from(source))
    .resize(size, size)
    .png()
    .toBuffer();
  await writeFile(`public/icons/${name}`, png);
}
await writeFile("public/icons/icon.svg", svg(112, 1));
