// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { Codes } from "../../../../src/app/result/codes";
import type { Section } from "../../../../src/engine/section";

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const section = (
  course: string,
  id: string,
  extra: Partial<Section> = {},
): Section => ({
  course,
  id,
  campus: "gama",
  room: "S1",
  seats: null,
  professors: [],
  ...parseMeetingTimes("24M12"),
  ...extra,
});
const names = new Map([
  ["A", "Cálculo"],
  ["B", "Física"],
]);
const COPIED = "Copiado! Agora é no SIGAA.";
const picks = [section("A", "01"), section("B", "03")];

function clipboard(write: () => Promise<void>) {
  const writeText = vi.fn(write);
  vi.stubGlobal("navigator", { clipboard: { writeText } });
  return writeText;
}

describe("Codes", () => {
  it("shows code, Section, name, hours and place", () => {
    render(<Codes picks={picks} names={names} term="2027.1" />);
    const row = screen.getByText(/Cálculo/).closest("li") as HTMLElement;
    expect(row.textContent).toContain("A");
    expect(row.textContent).toContain("Turma 01");
    expect(row.textContent).toContain("seg e qua 08:00–09:50");
    expect(row.textContent).toContain("Gama, sala S1");
  });

  it("copies one code with its Section", async () => {
    const writeText = clipboard(async () => {});
    render(<Codes picks={picks} names={names} term="2027.1" />);
    fireEvent.click(screen.getByRole("button", { name: "Copiar B turma 03" }));
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe(COPIED),
    );
    expect(writeText).toHaveBeenCalledWith("B · Turma 03");
  });

  it("copies all of them, one per line", async () => {
    const writeText = clipboard(async () => {});
    render(<Codes picks={picks} names={names} term="2027.1" />);
    fireEvent.click(
      screen.getByRole("button", { name: /Copiar os 2 códigos/ }),
    );
    await waitFor(() =>
      expect(writeText).toHaveBeenCalledWith("A · Turma 01\nB · Turma 03"),
    );
    await waitFor(() =>
      expect(screen.getByRole("status").textContent).toBe(COPIED),
    );
  });

  it("says so only after the copy worked, and again for each copy", async () => {
    let finish = () => {};
    clipboard(() => new Promise((resolve) => (finish = resolve)));
    render(<Codes picks={picks} names={names} term="2027.1" />);
    const status = screen.getByRole("status");
    fireEvent.click(screen.getByRole("button", { name: "Copiar A turma 01" }));
    expect(status.textContent).toBe("");
    await act(async () => finish());
    const first = screen.getByText(COPIED);
    expect(status.contains(first)).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Copiar B turma 03" }));
    await act(async () => finish());
    // A new node with the same words: it is announced again, and moves again.
    expect(screen.getByText(COPIED)).not.toBe(first);
    expect(screen.getByRole("status")).toBe(status);
  });

  it("goes from the copy that worked to the one that failed, and back", async () => {
    let blocked = false;
    clipboard(async () => {
      if (blocked) throw new Error("blocked");
    });
    render(<Codes picks={picks} names={names} term="2027.1" />);
    const all = screen.getByRole("button", { name: /Copiar os 2 códigos/ });
    const status = screen.getByRole("status");
    for (const [now, says] of [
      [false, COPIED],
      [true, "O navegador não deixou copiar. Selecione o texto abaixo."],
      [false, COPIED],
    ] as const) {
      blocked = now;
      await act(async () => fireEvent.click(all));
      expect(status.textContent).toBe(says);
      expect(screen.queryAllByRole("textbox")).toHaveLength(now ? 1 : 0);
    }
  });

  it("offers the text to copy by hand when the browser blocks the clipboard", async () => {
    clipboard(async () => {
      throw new Error("blocked");
    });
    render(<Codes picks={picks} names={names} term="2027.1" />);
    fireEvent.click(
      screen.getByRole("button", { name: /Copiar os 2 códigos/ }),
    );
    const box = (await screen.findByRole("textbox")) as HTMLTextAreaElement;
    expect(box.readOnly).toBe(true);
    expect(box.value).toBe("A · Turma 01\nB · Turma 03");
  });

  it("explains the seats once, wherever the Sections are", () => {
    vi.useFakeTimers({ now: new Date("2027-03-06T10:00:00-03:00") });
    render(
      <Codes
        picks={[picks[0], section("B", "03", { campus: "darcy-ribeiro" })]}
        names={names}
        term="2027.1"
      />,
    );
    expect(screen.getAllByText(/reservada/)).toHaveLength(1);
  });

  it("warns of reserved seats in the second round also when every Section is at Gama", () => {
    vi.useFakeTimers({ now: new Date("2027-03-06T10:00:00-03:00") });
    const seats = { offered: 40, taken: 10 };
    render(
      <Codes
        picks={[section("A", "01", { seats }), section("B", "03", { seats })]}
        names={names}
        term="2027.1"
      />,
    );
    expect(screen.getAllByText(/podem ser reservadas/)).toHaveLength(1);
  });

  it("speaks of no reservation in the extraordinary enrollment, not even for another campus", () => {
    vi.useFakeTimers({ now: new Date("2027-03-12T10:00:00-03:00") });
    render(
      <Codes
        picks={[section("B", "03", { campus: "darcy-ribeiro" })]}
        names={names}
        term="2027.1"
      />,
    );
    expect(screen.queryByText(/reservada/)).toBeNull();
    expect(screen.getByText(/ordem de chegada/)).toBeTruthy();
  });

  it("keeps the text to copy by hand true to the schedule after a swap", async () => {
    clipboard(async () => {
      throw new Error("blocked");
    });
    const { rerender } = render(
      <Codes picks={picks} names={names} term="2027.1" />,
    );
    fireEvent.click(
      screen.getByRole("button", { name: /Copiar os 2 códigos/ }),
    );
    const box = (await screen.findByRole("textbox")) as HTMLTextAreaElement;
    expect(box.value).toContain("A · Turma 01");
    const swapped = [section("A", "07"), picks[1]];
    rerender(<Codes picks={swapped} names={names} term="2027.1" />);
    expect(box.value).toContain("A · Turma 07");
    expect(box.value).not.toContain("Turma 01");
  });
});
