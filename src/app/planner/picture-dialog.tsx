import { useEffect, useRef, useState } from "react";
import type { Section } from "../../engine/section";
import {
  type Look,
  type PictureShape,
  weekPicture,
} from "../../export/week-picture";
import { Dialog } from "../dialog";
import { PAINTS } from "../icons/atlas";
import { artOf, drawingOf } from "../icons/course-icon";
import { loadFiles, loadFonts, paintPicture } from "./paint-picture";

const LOOKS: readonly (readonly [Look, string])[] = [
  ["calendar", "Calendário"],
  ["window", "Janela no Cerrado"],
];
const SHAPES: readonly (readonly [PictureShape, string])[] = [
  ["wide", "Deitada"],
  ["story", "Em pé, para story"],
];

function Choice<T extends string>({
  legend,
  options,
  value,
  onChange,
}: {
  legend: string;
  options: readonly (readonly [T, string])[];
  value: T;
  onChange: (value: T) => void;
}) {
  return (
    <fieldset>
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map(([option, label]) => (
          <label
            key={option}
            className="flex min-h-11 items-center gap-2 rounded-control border border-line-strong px-3 text-sm font-medium hover:bg-surface-2 has-checked:bg-accent-soft"
          >
            <input
              type="radio"
              name={legend}
              checked={option === value}
              onChange={() => onChange(option)}
              className="size-4 accent-accent"
            />
            {label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const icon = (course: string, name: string) => {
  const drawing = drawingOf(course, name);
  if (!drawing) return undefined;
  const { paths, wide } = artOf(drawing.pixels);
  return {
    wide,
    paths: paths.map(([paint, path]) => [PAINTS[paint], path] as const),
  };
};

/** The picture of the week, seen before it is downloaded (ADR 0057). */
export function PictureDialog({
  picks,
  names,
  term,
  onClose,
  onDownload,
}: {
  picks: readonly Section[];
  names: ReadonlyMap<string, string>;
  term: string;
  onClose: () => void;
  onDownload: (picture: Blob) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [look, setLook] = useState<Look>("calendar");
  const [shape, setShape] = useState<PictureShape>("wide");
  const wanted = `${look}-${shape}`;
  const [painted, setPainted] = useState("");
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let left = false;
    void Promise.all([loadFiles(shape), loadFonts(look)]).then(
      ([files, fonts]) => {
        if (left || !canvas.current) return;
        const picture = weekPicture({ picks, names, term, look, shape, icon });
        paintPicture(canvas.current, picture, files, fonts);
        setPainted(`${look}-${shape}`);
      },
    );
    return () => {
      left = true;
    };
  }, [picks, names, term, look, shape]);
  const ready = painted === wanted;
  return (
    <Dialog title="Baixar imagem" onClose={onClose}>
      <div className="space-y-4">
        <Choice
          legend="Desenho"
          options={LOOKS}
          value={look}
          onChange={setLook}
        />
        <Choice
          legend="Formato"
          options={SHAPES}
          value={shape}
          onChange={setShape}
        />
        <p className="text-sm text-ink-muted">
          {shape === "story"
            ? "Só com os nomes, os dias e os horários: sem sala, turma nem docente."
            : "Com a turma e a sala de cada aula, sem docente."}
        </p>
        <canvas
          ref={canvas}
          role="img"
          aria-label="Prévia da imagem da sua semana"
          className="mx-auto block max-h-[42dvh] max-w-full rounded-card border border-line"
        />
        <button
          type="button"
          disabled={!ready}
          onClick={() =>
            canvas.current?.toBlob((picture) => {
              setFailed(!picture);
              if (picture) onDownload(picture);
            }, "image/png")
          }
          className="min-h-11 rounded-control bg-accent px-4 font-semibold text-on-accent hover:bg-accent-hover disabled:bg-tint disabled:text-ink-muted"
        >
          Baixar esta imagem
        </button>
        {failed && (
          <p role="alert" className="text-sm">
            O navegador não conseguiu gerar a imagem. Tente a outra opção.
          </p>
        )}
      </div>
    </Dialog>
  );
}
