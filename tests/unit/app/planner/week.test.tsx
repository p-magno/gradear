// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { Week } from "../../../../src/app/planner/week";
import { EMPTY_WEEK } from "../../../../src/engine/week-mask";
import type { Section } from "../../../../src/engine/section";

afterEach(cleanup);

const section = (
  course: string,
  times: string,
  more: Partial<Section> = {},
): Section => ({
  course,
  id: "01",
  campus: "gama",
  room: "S1",
  seats: null,
  professors: ["LIA NOGUEIRA"],
  ...parseMeetingTimes(times),
  ...more,
});
const names = new Map([
  ["ED1", "Estruturas de Dados 1"],
  ["IA", "Introdução à IA"],
  ["MAT0026", "Cálculo"],
  ["FGA0026", "Programação"],
]);
const picks = [
  section("ED1", "35T23"),
  section("IA", "7M12", { campus: "darcy-ribeiro", room: null }),
];
const at = (times: string) => parseMeetingTimes(times).week;
const show = (
  sections = picks,
  { onMark = vi.fn(), avoid = EMPTY_WEEK, blocked = EMPTY_WEEK } = {},
) =>
  render(
    <Week
      picks={sections}
      names={names}
      avoid={avoid}
      blocked={blocked}
      onMark={onMark}
    />,
  );
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const focused = () => document.activeElement;

describe("Week", () => {
  it("draws one block for each class, with its place and hours", () => {
    show();
    const blocks = screen.getAllByTestId("class");
    expect(blocks.map((b) => b.getAttribute("aria-label"))).toEqual([
      "Estruturas de Dados 1, Terça 14:00–15:50, Gama, sala S1",
      "Estruturas de Dados 1, Quinta 14:00–15:50, Gama, sala S1",
      "Introdução à IA, Sábado 08:00–09:50, Darcy Ribeiro",
    ]);
  });
  it("writes the short name and the section on each block, whatever the width", () => {
    render(
      <Week
        picks={[section("MAT0026", "2M1"), section("FGA0026", "3M1")]}
        names={names}
        looks={
          new Map([
            ["MAT0026", { short: "Cálc.", color: 1 }],
            ["FGA0026", { short: "Prog.", color: 2 }],
          ])
        }
        avoid={EMPTY_WEEK}
        blocked={EMPTY_WEEK}
        onMark={vi.fn()}
      />,
    );
    const blocks = screen.getAllByTestId("class");
    expect(blocks[0].textContent).toBe("Cálc.");
    expect(blocks[1].textContent).toBe("Prog.");
  });
  it("shows the same classes as a table, day by day", () => {
    show();
    fireEvent.click(screen.getByRole("button", { name: "Tabela" }));
    const rows = within(screen.getByRole("table")).getAllByRole("row");
    expect(rows.slice(1).map((r) => r.textContent)).toEqual([
      "Terça14:00–15:50Estruturas de Dados 1turma 01Gama, sala S1Lia Nogueira",
      "Quinta14:00–15:50Estruturas de Dados 1turma 01Gama, sala S1Lia Nogueira",
      "Sábado08:00–09:50Introdução à IAturma 01Darcy RibeiroLia Nogueira",
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Calendário" }));
    expect(screen.queryByRole("table")).toBeNull();
  });
  it("hides the evening when there is no evening class", () => {
    show();
    expect(screen.queryByText("19:00")).toBeNull();
    cleanup();
    show([section("ED1", "2N12")]);
    expect(screen.getByText("19:00")).toBeTruthy();
  });
  it("shows the evening to who asks, to mark an hour there", () => {
    show();
    fireEvent.click(button("Mostrar a noite"));
    expect(button("Segunda 19:00")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Mostrar a noite" }),
    ).toBeNull();
    cleanup();
    show(picks, { blocked: at("2N1") });
    expect(button("Segunda 19:00, não posso")).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Mostrar a noite" }),
    ).toBeNull();
  });
});

describe("an hour of the week", () => {
  it("says its day, its hour, the class and the mark", () => {
    show(picks, { avoid: at("2M1 3T2"), blocked: at("4M1 3T3") });
    for (const name of [
      "Segunda 08:55",
      "Segunda 08:00, evitar",
      "Quarta 08:00, não posso",
      "Terça 14:00, Estruturas de Dados 1, evitar",
      "Terça 14:55, Estruturas de Dados 1, não posso",
      "Quinta 14:00, Estruturas de Dados 1",
      "Sábado 08:55, Introdução à IA",
    ])
      expect(button(name)).toBeTruthy();
  });
  it("has the mark written on it, over a class too", () => {
    show(picks, { avoid: at("2M1"), blocked: at("3T3") });
    expect(button("Segunda 08:00, evitar").textContent).toBe("evitar");
    expect(
      button("Terça 14:55, Estruturas de Dados 1, não posso").textContent,
    ).toBe("não posso");
    expect(button("Quarta 08:00").textContent).toBe("");
  });
  it("tells on the class that it is in a marked hour", () => {
    show(picks, { avoid: at("5T2"), blocked: at("3T3") });
    expect(
      screen
        .getAllByTestId("class")
        .map((block) => block.getAttribute("aria-label")),
    ).toEqual([
      "Estruturas de Dados 1, Terça 14:00–15:50, Gama, sala S1, num horário em que você não pode",
      "Estruturas de Dados 1, Quinta 14:00–15:50, Gama, sala S1, num horário que você quer evitar",
      "Introdução à IA, Sábado 08:00–09:50, Darcy Ribeiro",
    ]);
  });

  it("opens a bar with the two marks, and marks nothing by itself", () => {
    const onMark = vi.fn();
    show(picks, { onMark });
    const slot = button("Segunda 08:00");
    expect(slot.getAttribute("aria-expanded")).toBe("false");
    fireEvent.click(slot);
    expect(onMark).not.toHaveBeenCalled();
    expect(slot.getAttribute("aria-expanded")).toBe("true");
    const bar = screen.getByRole("group", { name: "Segunda 08:00–08:55" });
    expect(focused()).toBe(bar);
    expect(bar.id).toBe(slot.getAttribute("aria-controls"));
    expect(
      within(bar)
        .getAllByRole("button")
        .map(({ textContent }) => textContent),
    ).toEqual(["Evitar", "Não posso"]);
    expect(bar.textContent).toContain("Livre");
  });
  it("says in the bar which class is there", () => {
    show();
    fireEvent.click(button("Terça 14:55, Estruturas de Dados 1"));
    const bar = screen.getByRole("group", {
      name: "Terça 14:55–15:50, Estruturas de Dados 1, turma 01",
    });
    expect(bar.textContent).toContain("Estruturas de Dados 1 · turma 01");
  });
  it.each([
    ["Evitar", "avoid"],
    ["Não posso", "blocked"],
  ])(
    "marks only the touched hour with “%s”, and goes back to it",
    (name, as) => {
      const onMark = vi.fn();
      show(picks, { onMark });
      const slot = button("Terça 14:55, Estruturas de Dados 1");
      fireEvent.click(slot);
      fireEvent.click(button(name));
      expect(onMark.mock.calls).toEqual([[at("3T3"), as]]);
      expect(screen.queryByRole("group", { name: /^Terça/ })).toBeNull();
      expect(focused()).toBe(slot);
    },
  );
  it("changes one mark for the other, and has “Limpar” only when marked", () => {
    const onMark = vi.fn();
    show(picks, { onMark, avoid: at("2M1"), blocked: at("2M2") });
    fireEvent.click(button("Segunda 08:00, evitar"));
    expect(button("Evitar").getAttribute("aria-pressed")).toBe("true");
    expect(button("Não posso").getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(button("Não posso"));
    expect(onMark).toHaveBeenLastCalledWith(at("2M1"), "blocked");
    fireEvent.click(button("Segunda 08:55, não posso"));
    fireEvent.click(button("Limpar"));
    expect(onMark).toHaveBeenLastCalledWith(at("2M2"), null);
    fireEvent.click(button("Quarta 08:00"));
    expect(screen.queryByRole("button", { name: "Limpar" })).toBeNull();
  });
  it("takes the mark off when its own button is pressed again", () => {
    const onMark = vi.fn();
    show(picks, { onMark, blocked: at("2M1") });
    fireEvent.click(button("Segunda 08:00, não posso"));
    fireEvent.click(button("Não posso"));
    expect(onMark.mock.calls).toEqual([[at("2M1"), null]]);
  });
  it("closes the bar with Escape or with another touch on the hour, and goes back to it", () => {
    show();
    const slot = button("Segunda 08:00");
    const bar = () => screen.queryByRole("group", { name: /^Segunda/ });
    fireEvent.click(slot);
    fireEvent.keyDown(bar()!, { key: "Escape" });
    expect(bar()).toBeNull();
    expect(focused()).toBe(slot);
    fireEvent.click(slot);
    fireEvent.click(slot);
    expect(bar()).toBeNull();
    expect(focused()).toBe(slot);
  });
  it("keeps the focus in the calendar when the evening goes away with its last mark", () => {
    const { rerender } = show(picks, { blocked: at("2N1") });
    const onMark = () =>
      rerender(
        <Week
          picks={picks}
          names={names}
          avoid={EMPTY_WEEK}
          blocked={EMPTY_WEEK}
          onMark={vi.fn()}
        />,
      );
    rerender(
      <Week
        picks={picks}
        names={names}
        avoid={EMPTY_WEEK}
        blocked={at("2N1")}
        onMark={onMark}
      />,
    );
    fireEvent.click(button("Segunda 19:00, não posso"));
    fireEvent.click(button("Limpar"));
    expect(screen.queryByRole("button", { name: /19:00/ })).toBeNull();
    expect(focused()).toBe(button("Segunda 16:55"));
  });
});

describe("the marked hours in words", () => {
  it("joins the hours in a row, and lets go of all of them", () => {
    const onMark = vi.fn();
    show(picks, { onMark, avoid: at("7M1"), blocked: at("24M12 3T2") });
    const list = within(screen.getByRole("list", { name: "Você não pode" }));
    expect(
      list.getAllByRole("button").map((b) => b.getAttribute("aria-label")),
    ).toEqual([
      "Liberar Segunda 08:00–09:50",
      "Liberar Terça 14:00–14:55",
      "Liberar Quarta 08:00–09:50",
    ]);
    expect(list.getByText(/Terça/).textContent).toBe(
      "Terça 14:00–14:55 (tem Estruturas de Dados 1)\u00a0×",
    );
    fireEvent.click(button("Liberar Segunda 08:00–09:50"));
    expect(onMark).toHaveBeenLastCalledWith(at("2M12"), null);
    expect(focused()?.getAttribute("aria-label")).toMatch(/^Segunda 08:00/);
    fireEvent.click(button("Deixar de evitar Sábado 08:00"));
    expect(onMark).toHaveBeenLastCalledWith(at("7M1"), null);
  });
  it("stays with the table, and goes away with the last mark", () => {
    show(picks, { blocked: at("2M1") });
    fireEvent.click(button("Tabela"));
    expect(button("Liberar Segunda 08:00–08:55")).toBeTruthy();
    cleanup();
    show();
    expect(screen.queryByText("Você não pode")).toBeNull();
  });
});
