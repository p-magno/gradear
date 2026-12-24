// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { ExportButtons } from "../../../../src/app/planner/export-buttons";
import { paintPicture } from "../../../../src/app/planner/paint-picture";
import { weekPicture } from "../../../../src/export/week-picture";

const picks = [
  {
    course: "FGA0146",
    id: "01",
    campus: "gama",
    room: "S10",
    seats: null,
    professors: [],
    ...parseMeetingTimes("24M12"),
  },
];
const names = new Map([["FGA0146", "Redes"]]);

const written: string[] = [];
const inks: string[] = [];
const context = {
  fillRect: vi.fn(),
  beginPath: vi.fn(),
  rect: vi.fn(),
  roundRect: vi.fn(),
  fillStyle: "",
  fill: vi.fn((path?: unknown) => {
    if (path) inks.push(context.fillStyle);
  }),
  save: vi.fn(),
  restore: vi.fn(),
  translate: vi.fn(),
  scale: vi.fn(),
  rotate: vi.fn(),
  drawImage: vi.fn(),
  fillText: vi.fn((value: string) => written.push(value)),
};
let blob: Blob | null;

beforeEach(() => {
  written.length = 0;
  inks.length = 0;
  blob = new Blob(["png"], { type: "image/png" });
  vi.stubGlobal("Path2D", class {});
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
    context as never,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) =>
    done(blob),
  );
  HTMLImageElement.prototype.decode = vi.fn(() => Promise.resolve());
  URL.createObjectURL = vi.fn(() => "blob:picture");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockReturnValue();
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const open = async () => {
  render(
    <ExportButtons
      picks={picks}
      names={names}
      term="2027.1"
      disabled={false}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Baixar imagem" }));
  await ready();
};
const save = () =>
  screen.getByRole<HTMLButtonElement>("button", {
    name: "Baixar esta imagem",
  });
const ready = () => waitFor(() => expect(save().disabled).toBe(false));
const canvas = () => screen.getByRole<HTMLCanvasElement>("img");

describe("choosing the picture of the week", () => {
  it("opens on the calendar, wide, and shows it before the download", async () => {
    await open();
    expect(
      screen.getByRole<HTMLInputElement>("radio", { name: "Calendário" })
        .checked,
    ).toBe(true);
    expect([canvas().width, canvas().height]).toEqual([1600, 1000]);
    expect(written).toContain("T01 · S10");
    expect(inks.length).toBeGreaterThan(0);
    for (const ink of inks) expect(ink).toMatch(/^#[0-9a-f]{6}$/i);
    expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();
    fireEvent.click(save());
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(HTMLAnchorElement.prototype.click).toHaveBeenCalledOnce();
  });

  it("paints again for a story, and says what stays out", async () => {
    await open();
    written.length = 0;
    fireEvent.click(screen.getByRole("radio", { name: /story/ }));
    expect(save().disabled).toBe(true);
    await ready();
    expect([canvas().width, canvas().height]).toEqual([1080, 1920]);
    expect(written).not.toContain("T01 · S10");
    expect(screen.getByText(/sem sala, turma nem docente/)).toBeDefined();
    written.length = 0;
    fireEvent.click(screen.getByRole("radio", { name: "Janela no Cerrado" }));
    await ready();
    expect(written).toContain("2027.1 · 1 disciplina");
  });

  it("comes out without the scenery when it cannot be loaded", async () => {
    HTMLImageElement.prototype.decode = vi.fn(() =>
      Promise.reject(new Error()),
    );
    await open();
    expect(context.drawImage).not.toHaveBeenCalled();
    expect(written).toContain("gradear.com.br");
  });

  it("says when the browser cannot make the file", async () => {
    await open();
    blob = null;
    fireEvent.click(save());
    expect(screen.getByRole("alert").textContent).toContain("não conseguiu");
    expect(HTMLAnchorElement.prototype.click).not.toHaveBeenCalled();
  });

  it("closes", async () => {
    await open();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("radio")).toBeNull();
  });
});

it("cuts the scenery to the box instead of stretching it", () => {
  const picture = weekPicture({
    picks,
    names,
    term: "2027.1",
    look: "calendar",
    shape: "story",
    icon: () => undefined,
  });
  const scene = { naturalWidth: 300, naturalHeight: 620 } as HTMLImageElement;
  paintPicture(
    document.createElement("canvas"),
    picture,
    { scene, brand: null },
    { text: "a", pixel: "b" },
  );
  const [, x, y, width, height] = context.drawImage.mock.calls[0];
  expect(width / height).toBeCloseTo(1080 / 1920);
  expect(x).toBeCloseTo(0);
  expect(y).toBeGreaterThan(0);
});
