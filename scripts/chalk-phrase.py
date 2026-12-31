"""Writes the outline of a phrase in chalk for src/app/chalk/phrases.ts (ADR 0068).

    python3 -m venv /tmp/chalk && /tmp/chalk/bin/pip install fonttools uharfbuzz
    /tmp/chalk/bin/python scripts/chalk-phrase.py Caveat-Bold.ttf "ouça a sua grade"

The font is Caveat Bold (weight 700, SIL Open Font License 1.1), from Google Fonts. It stays out
of the repository and of the site. The phrase is shaped by HarfBuzz, as in a browser, so that the
alternate letters of the font come out the same.
"""

import sys

import uharfbuzz as hb
from fontTools.pens.qu2cuPen import Qu2CuPen
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.ttLib import TTFont

SIZE = 23  # The size of the letters and of the line, in pixels.
UNITS = 10  # The outline counts tenths of a pixel.
ERROR = 4  # How far a simpler curve may be from the font, in the units of the font.


def outline(font_path: str, phrase: str) -> tuple[int, str]:
    font = TTFont(font_path)
    glyphs, names = font.getGlyphSet(), font.getGlyphOrder()
    scale = SIZE * UNITS / font["head"].unitsPerEm
    up, down = font["hhea"].ascent, font["hhea"].descent
    baseline = (SIZE * UNITS - (up - down) * scale) / 2 + up * scale

    text = hb.Buffer()
    text.add_str(phrase)
    text.guess_segment_properties()
    hb.shape(hb.Font(hb.Face(hb.Blob.from_file_path(font_path))), text)

    path, x = "", 0
    for info, place in zip(text.glyph_infos, text.glyph_positions):
        name = names[info.codepoint]
        pen = DecomposingRecordingPen(glyphs)
        glyphs[name].draw(Qu2CuPen(pen, ERROR, all_cubic=False))

        def on_page(point):
            return (
                round((x + place.x_offset + point[0]) * scale),
                round(baseline - (place.y_offset + point[1]) * scale),
            )

        here = (0, 0)
        for command, points in pen.value:
            if command == "closePath":
                path += "z"
                continue
            for letter, group in steps(command, points):
                ends = [on_page(point) for point in group]
                origin = (0, 0) if letter == "M" else here
                here = ends[-1]
                path += letter + numbers(
                    n for px, py in ends for n in (px - origin[0], py - origin[1])
                )
        x += place.x_advance
    return round(x * scale), path


def steps(command, points):
    """One letter of an SVG path and its points; a TrueType curve may be several."""
    if command != "qCurveTo":
        yield {"moveTo": "M", "lineTo": "l", "curveTo": "c"}[command], points
        return
    *controls, end = points
    for i, control in enumerate(controls):
        after = controls[i + 1] if i + 1 < len(controls) else None
        middle = (
            ((control[0] + after[0]) / 2, (control[1] + after[1]) / 2) if after else end
        )
        yield "q", (control, middle)


def numbers(values) -> str:
    text = ""
    for value in values:
        text += str(value) if not text or value < 0 else f" {value}"
    return text


if __name__ == "__main__":
    width, path = outline(sys.argv[1], sys.argv[2])
    print(f'{{\n  width: {width},\n  outline:\n    "{path}",\n}};')
