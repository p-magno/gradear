import { useState } from "react";
import { termDates } from "../../adapters/unb/terms";
import type { Section } from "../../engine/section";
import { scheduleToIcs } from "../../export/ics";
import { PictureDialog } from "./picture-dialog";

function download(blob: Blob, name: string) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = name;
  link.click();
  URL.revokeObjectURL(link.href);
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
  const [choosing, setChoosing] = useState(false);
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
        onClick={() => setChoosing(true)}
      >
        Baixar imagem
      </button>
      {choosing && (
        <PictureDialog
          picks={picks}
          names={names}
          term={term}
          onClose={() => setChoosing(false)}
          onDownload={(picture) => download(picture, `gradear-${term}.png`)}
        />
      )}
    </div>
  );
}
