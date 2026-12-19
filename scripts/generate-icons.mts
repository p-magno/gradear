// Draws the app icons from one SVG: a timetable grid of 3x3 rounded blocks, three of them in the
// accent colour, on the paper colour of docs/DESIGN-SYSTEM.md.
// Run by hand when the design changes: node scripts/generate-icons.mts
// It uses the sharp that Next.js already installs; the generated PNGs are committed.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const PAPER = "#f6f5f1";
const ACCENT = "#1f6feb";
const EMPTY = "#c8c3b6";
const BORDER = "#dfdcd2";
const FILLED = new Set(["0,0", "1,1", "2,2"]);

/**
 * `side` is the width of the whole grid in a 512 box. The maskable icon keeps it inside the
 * central 80% circle (half the diagonal below 205) so a round mask never cuts a block.
 */
function svg(corner: number, side: number): string {
  const gap = side * 0.08;
  const cell = (side - 2 * gap) / 3;
  const start = (512 - side) / 2;
  const blocks = [0, 1, 2].flatMap((row) =>
    [0, 1, 2].map((col) => {
      const fill = FILLED.has(`${row},${col}`) ? ACCENT : EMPTY;
      const x = start + col * (cell + gap);
      const y = start + row * (cell + gap);
      return `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="${cell * 0.22}" fill="${fill}"/>`;
    }),
  );
  const border =
    corner > 0
      ? `<rect x="3" y="3" width="506" height="506" rx="${corner}" fill="none" stroke="${BORDER}" stroke-width="6"/>`
      : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="${corner}" fill="${PAPER}"/>
  ${border}
  ${blocks.join("\n  ")}
</svg>`;
}

const files = [
  { name: "icon-192.png", size: 192, svg: svg(96, 300) },
  { name: "icon-512.png", size: 512, svg: svg(112, 300) },
  { name: "icon-maskable-512.png", size: 512, svg: svg(0, 280) },
  { name: "apple-touch-icon.png", size: 180, svg: svg(0, 320) },
];

await mkdir("public/icons", { recursive: true });
for (const { name, size, svg: source } of files) {
  const png = await sharp(Buffer.from(source))
    .resize(size, size)
    .png()
    .toBuffer();
  await writeFile(`public/icons/${name}`, png);
}
await writeFile("public/icons/icon.svg", svg(112, 300));
