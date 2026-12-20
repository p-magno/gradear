// Run with node scripts/generate-icons.mts when the calendar artwork changes.
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";

const calendar = "public/brand/calendar.png";
const background = "#172927";
await mkdir("public/icons", { recursive: true });
for (const [name, size, side] of [
  ["icon-192", 192, 192],
  ["icon-512", 512, 512],
  ["icon-maskable-512", 512, 288],
  ["apple-touch-icon", 180, 156],
] as const) {
  const image = sharp(calendar).resize(side);
  if (side < size) {
    const pad = (size - side) / 2;
    image
      .flatten({ background })
      .extend({ top: pad, bottom: pad, left: pad, right: pad, background });
  }
  await image.png().toFile(`public/icons/${name}.png`);
}

// ICO directory with PNG entries for compact browser tabs and high-density displays.
const sizes = [16, 32, 48, 64];
const header = Buffer.alloc(6 + sizes.length * 16);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
const images: Buffer[] = [];
let offset = header.length;
for (const [index, size] of sizes.entries()) {
  const png = await sharp(calendar).resize(size).png().toBuffer();
  const entry = 6 + index * 16;
  header[entry] = size;
  header[entry + 1] = size;
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(png.length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  images.push(png);
  offset += png.length;
}
await writeFile("src/app/favicon.ico", Buffer.concat([header, ...images]));
