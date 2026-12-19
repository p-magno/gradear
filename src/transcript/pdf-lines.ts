export interface PdfTextItem {
  readonly str: string;
  /** PDF text matrix; indexes 4 and 5 are the x and y of the item. */
  readonly transform: readonly number[];
}

const SAME_LINE = 2;

/** Joins the text items of a page into lines, top to bottom, left to right. */
export function itemsToLines(items: readonly PdfTextItem[]): string[] {
  const filled = items
    .filter((item) => item.str.trim() !== "")
    .sort((a, b) => b.transform[5] - a.transform[5]);
  const lines: PdfTextItem[][] = [];
  for (const item of filled) {
    const line = lines.at(-1);
    if (
      line &&
      Math.abs(line[0].transform[5] - item.transform[5]) <= SAME_LINE
    ) {
      line.push(item);
    } else {
      lines.push([item]);
    }
  }
  return lines.map((line) =>
    line
      .sort((a, b) => a.transform[4] - b.transform[4])
      .map((item) => item.str.trim())
      .join(" "),
  );
}

/** Reads the text lines of a PDF on the device. pdf.js is loaded only when this runs. */
export async function extractPdfLines(file: Blob): Promise<string[]> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  if (typeof window !== "undefined") {
    pdfjs.GlobalWorkerOptions.workerSrc = new URL(
      "pdfjs-dist/legacy/build/pdf.worker.min.mjs",
      import.meta.url,
    ).toString();
  }
  const data = new Uint8Array(await file.arrayBuffer());
  const task = pdfjs.getDocument({ data });
  const pdf = await task.promise;
  try {
    const lines: string[] = [];
    for (let number = 1; number <= pdf.numPages; number++) {
      const page = await pdf.getPage(number);
      const { items } = await page.getTextContent();
      lines.push(
        ...itemsToLines(items.filter((item) => "str" in item) as PdfTextItem[]),
      );
    }
    return lines;
  } finally {
    await task.destroy();
  }
}
