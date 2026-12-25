# 0057. A picture of the week in two looks

- **Date:** 2026-12-24
- **Status:** Accepted
- **Relates to:** ADR 0029, ADR 0039

"Baixar imagem" gave a plain table with a strip on top. Nothing in it was from Gradear but the name.

## Options

The owner saw three looks, each wide and for a story, with a real light week and a full one:

1. **The window over the cerrado**, with the face of the site.
2. **A dark poster**, with the days as cards in the story.
3. **The calendar with a sprout**, where the mark becomes the frame of the week.

## Decision

The owner chose 1 and 3. The student picks the look and the shape and sees the picture before downloading it.

- **Wide** (1600 by 1000): each class has the name, the section and the room.
- **For a story** (1080 by 1920): only the name, the day and the time, with no section or room, since a story goes to people the student may not know.
- **No professor** in either.

Delegated by the owner, reversible:

- The calendar is the look that comes chosen, and wide is the shape.
- The picture is painted on a canvas instead of going through an SVG file. An SVG file cannot use the fonts of the page or the scenery unless they are written inside it.

## Consequences

- What to paint is a list made by a pure function, so the tests read the picture: what it says, the contrast (4.5:1 or more) and where each class sits.
- A class of one block has little height: it gives up the icon, and keeps the name, the section and the room. Only two short classes that share the hours, in different parts of the term, may lose the room.
- A cut name keeps its number, so that "Prática Médica 1" and "Prática Médica 2" stay apart.
- Long names use the short names of the narrow week, and are cut only when not even those fit.
- The table shows eight hours at least, so that a week with few classes is not stretched.
- Without the scenery (offline, first visit) the picture comes out over a plain sky.
- The scenery is the one of the day, whatever the theme.
