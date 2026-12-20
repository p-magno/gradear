// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MenuDialog,
  Rail,
  SideBody,
} from "../../../../src/app/planner/navigation";

afterEach(cleanup);

const side = {
  active: "week" as const,
  go: vi.fn(),
  term: "2027.1",
  collectedAt: "2026-12-19T10:00:00Z",
  newPath: false,
  campuses: true,
  equivalents: true,
  hasChosen: true,
  open: null,
};

describe("Rail", () => {
  const rail = (newPath: boolean, active: "week" | "guide" = "week") =>
    render(
      <Rail
        active={active}
        go={vi.fn()}
        newPath={newPath}
        onPath={vi.fn()}
        dark={false}
        onTheme={vi.fn()}
      />,
    );

  it("holds the five screens, and marks the one on show", () => {
    rail(false);
    const nav = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(
      nav
        .getAllByRole("button")
        .map((b) => b.textContent)
        .filter(Boolean),
    ).toEqual(["Matérias", "Grades", "Semana", "Comparar", "Pesos"]);
    expect(
      nav.getByRole("button", { name: "Semana" }).getAttribute("aria-current"),
    ).toBe("page");
  });

  it("adds the way back to the path only when the path is on", () => {
    rail(true);
    expect(screen.getByRole("button", { name: "Guia" })).toBeTruthy();
    cleanup();
    rail(true, "guide");
    expect(screen.getByRole("button", { name: "Início" })).toBeTruthy();
  });
});

describe("SideBody", () => {
  const labels = (props: Partial<typeof side>) => {
    render(<SideBody {...side} {...props} />);
    return screen.getAllByRole("button").map((b) => b.textContent);
  };

  it("offers only the history while the new screens are off", () => {
    expect(labels({})).toEqual(["Histórico"]);
  });

  it("offers the screens of the path when they are on", () => {
    expect(labels({ newPath: true })).toEqual([
      "Caminho guiado",
      "Importar ou buscar",
      "Histórico",
      "Campus",
      "Equivalências",
      "Grade escolhida",
    ]);
  });

  it("leaves campus, equivalences and the chosen schedule out when there is nothing to show", () => {
    expect(
      labels({
        newPath: true,
        campuses: false,
        equivalents: false,
        hasChosen: false,
      }),
    ).toEqual(["Caminho guiado", "Importar ou buscar", "Histórico"]);
  });

  it("says when the data came, and lists the open schedule with its colours", () => {
    render(
      <SideBody
        {...side}
        open={{
          rank: 3,
          sections: [
            { course: "A", short: "Estruturas 1", id: "02", color: 1 },
          ],
        }}
      />,
    );
    expect(screen.getByText(/Dados de 19\/12\/2026/)).toBeTruthy();
    expect(screen.getByText(/Grade aberta · #03/)).toBeTruthy();
    expect(screen.getByText("Estruturas 1")).toBeTruthy();
  });

  it("does not guess a date it cannot read", () => {
    render(<SideBody {...side} collectedAt="ontem" />);
    expect(screen.getByText(/data desconhecida/)).toBeTruthy();
  });

  it("goes to the panel and lets the menu close", () => {
    const go = vi.fn();
    const onClose = vi.fn();
    render(<SideBody {...side} go={go} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Histórico" }));
    expect(go).toHaveBeenCalledWith("history");
    expect(onClose).toHaveBeenCalled();
  });
});

describe("MenuDialog", () => {
  it("opens with the links and closes on its own button", () => {
    HTMLDialogElement.prototype.showModal ??= function () {
      this.setAttribute("open", "");
    };
    HTMLDialogElement.prototype.close ??= function () {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    };
    const onClose = vi.fn();
    render(<MenuDialog {...side} shown onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Fechar o menu" }));
    expect(onClose).toHaveBeenCalled();
  });
});
