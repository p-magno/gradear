import type {
  Look,
  PictureFile,
  PictureShape,
  Shape,
  WeekPicture,
} from "../../export/week-picture";

export type Files = Readonly<Record<PictureFile, CanvasImageSource | null>>;
export interface Fonts {
  readonly text: string;
  readonly pixel: string;
}

/** Fills the box without stretching: what is left over is cut on both sides. */
function cover(
  context: CanvasRenderingContext2D,
  file: HTMLImageElement,
  { x, y, width, height }: Extract<Shape, { kind: "image" }>,
) {
  const scale = Math.max(
    width / file.naturalWidth,
    height / file.naturalHeight,
  );
  const w = width / scale;
  const h = height / scale;
  context.drawImage(
    file,
    (file.naturalWidth - w) / 2,
    (file.naturalHeight - h) / 2,
    w,
    h,
    x,
    y,
    width,
    height,
  );
}

function paintShape(
  context: CanvasRenderingContext2D,
  shape: Shape,
  files: Files,
  fonts: Fonts,
) {
  if (shape.kind === "image") {
    const file = files[shape.file];
    // Large pixels stay sharp; the mark is made smaller, so it is smoothed.
    context.imageSmoothingEnabled = shape.file === "brand";
    if (file) cover(context, file as HTMLImageElement, shape);
    return;
  }
  if (shape.kind === "path") {
    context.save();
    context.translate(shape.x, shape.y);
    context.scale(shape.scale, shape.scale);
    for (const [paint, path] of shape.paths) {
      context.fillStyle = paint;
      context.fill(new Path2D(path));
    }
    context.restore();
    return;
  }
  context.fillStyle = shape.fill;
  if (shape.kind === "box") {
    context.beginPath();
    if (shape.radius > 0 && context.roundRect) {
      context.roundRect(
        shape.x,
        shape.y,
        shape.width,
        shape.height,
        shape.radius,
      );
    } else context.rect(shape.x, shape.y, shape.width, shape.height);
    context.fill();
    return;
  }
  context.save();
  context.translate(shape.x, shape.y);
  if (shape.turned) context.rotate(-Math.PI / 2);
  context.textAlign = shape.align;
  context.font = `${shape.weight} ${shape.size}px ${shape.pixel ? fonts.pixel : fonts.text}, sans-serif`;
  context.fillText(shape.value, 0, 0);
  context.restore();
}

/** Behind the scenery, for when it cannot be loaded. */
const SKY = "#8fc7ea";

/** Paints the week on a canvas, which uses the fonts the page already has. */
export function paintPicture(
  canvas: HTMLCanvasElement,
  picture: WeekPicture,
  files: Files,
  fonts: Fonts,
) {
  canvas.width = picture.width;
  canvas.height = picture.height;
  const context = canvas.getContext("2d");
  if (!context) return;
  context.fillStyle = SKY;
  context.fillRect(0, 0, picture.width, picture.height);
  for (const shape of picture.shapes) paintShape(context, shape, files, fonts);
}

async function load(address: string): Promise<HTMLImageElement | null> {
  const file = new Image();
  file.src = address;
  try {
    await file.decode();
    return file;
  } catch {
    return null;
  }
}

/** The scenery and the mark. One that does not come is left out of the picture. */
export async function loadFiles(shape: PictureShape): Promise<Files> {
  const [scene, brand] = await Promise.all([
    load(`/scenery/cerrado-day${shape === "story" ? "-phone" : ""}.webp`),
    load("/brand/calendar.png"),
  ]);
  return { scene, brand };
}

/** The fonts of the page, under the names the build gave them. */
export async function loadFonts(look: Look): Promise<Fonts> {
  const style = getComputedStyle(document.documentElement);
  const family = (name: string) =>
    style.getPropertyValue(name).trim() || "sans-serif";
  const fonts = {
    text: family("--font-ibm-plex-sans"),
    pixel: family("--font-pixel"),
  };
  const wanted = [400, 600, 700].map(
    (weight) => `${weight} 20px ${fonts.text}`,
  );
  // Only the calendar has a title in pixels.
  if (look === "calendar") wanted.push(`400 20px ${fonts.pixel}`);
  // Without a font the browser paints with another one: the picture still comes out.
  await Promise.allSettled(
    wanted.map((font) => document.fonts?.load(font, "Minha semana ç")),
  );
  return fonts;
}
