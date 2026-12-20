import { termDates } from "../../adapters/unb/terms";
import type { Section } from "../../engine/section";
import { scheduleToIcs } from "../../export/ics";
import { weekSvg } from "../../export/week-image";

function download(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
}

async function toPng(svg: string): Promise<Blob> {
  const image = new Image();
  image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = image.naturalWidth * 2;
  canvas.height = image.naturalHeight * 2;
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject()), "image/png"),
  );
}

const STYLE =
  "min-h-11 rounded-control border border-line-strong px-3 text-sm font-medium hover:bg-surface-2 disabled:bg-tint disabled:text-ink-muted md:min-h-9";

export function ExportButtons({
  picks,
  names,
  term,
  disabled,
}: {
  disabled: boolean;
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  term: string;
}) {
  const dates = termDates(term);
  return (
    <div className="flex flex-wrap gap-2">
      {dates && (
        <button
          type="button"
          disabled={disabled}
          className={STYLE}
          onClick={() =>
            download(
              new Blob([scheduleToIcs(picks, names, dates)], {
                type: "text/calendar",
              }),
              `gradear-${term}.ics`,
            )
          }
        >
          Pôr no calendário (.ics)
        </button>
      )}
      <button
        type="button"
        disabled={disabled}
        className={STYLE}
        onClick={async () =>
          download(
            await toPng(weekSvg(picks, names, `Minha grade ${term} · Gradear`)),
            `gradear-${term}.png`,
          )
        }
      >
        Baixar imagem
      </button>
    </div>
  );
}
