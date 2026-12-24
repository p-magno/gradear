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
  collectedAt: "2026-12-19",
  campuses: true,
  equivalents: true,
  hasChosen: true,
  onTour: vi.fn(),
  open: null,
};

describe("Rail", () => {
  const rail = (active: "week" | "guide" = "week") =>
    render(
      <Rail
        active={active}
        go={vi.fn()}
        onPath={vi.fn()}
        dark={false}
        onTheme={vi.fn()}
      />,
    );

  it("holds the five screens, and marks the one on show", () => {
    rail();
    const nav = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(
      nav
        .getAllByRole("button")
        .map((b) => b.textContent)
        .filter(Boolean),
    ).toEqual([
      "Início",
      "Disciplinas",
      "Grades",
      "Semana",
      "Comparar",
      "Pesos",
    ]);
    expect(
      nav.getByRole("button", { name: "Semana" }).getAttribute("aria-current"),
    ).toBe("page");
  });

  it("names the way back to the path the same wherever the student is", () => {
    rail();
    expect(screen.getByRole("button", { name: "Início" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Guia" })).toBeNull();
    cleanup();
    rail("guide");
    expect(screen.getByRole("button", { name: "Início" })).toBeTruthy();
  });
});

describe("SideBody", () => {
  const labels = (props: Partial<typeof side>) => {
    render(<SideBody {...side} {...props} />);
    return screen.getAllByRole("button").map((b) => b.textContent);
  };

  it("offers every screen", () => {
    expect(labels({})).toEqual([
      "Já cursei",
      "Quero pegar",
      "Achar a grade",
      "Campus",
      "Equivalências",
      "Grade escolhida",
      "Conhecer o site",
    ]);
  });

  it("leaves campus, equivalences and the chosen schedule out when there is nothing to show", () => {
    expect(
      labels({
        campuses: false,
        equivalents: false,
        hasChosen: false,
      }),
    ).toEqual(["Já cursei", "Quero pegar", "Achar a grade", "Conhecer o site"]);
  });

  it("marks the first stop also on the screens that belong to it", () => {
    for (const active of ["start", "history", "degree"] as const) {
      render(<SideBody {...side} active={active as typeof side.active} />);
      expect(
        screen
          .getByRole("button", { name: "Já cursei" })
          .getAttribute("aria-current"),
      ).toBe("page");
      cleanup();
    }
  });

  it("says when the data came, and lists the open schedule with its colours", () => {
    render(
      <SideBody
        {...side}
        open={{
          rank: 3,
          sections: [
            {
              course: "A",
              name: "Engenharia de Segurança do Trabalho",
              id: "02",
              color: 1,
            },
          ],
        }}
      />,
    );
    expect(screen.getByText(/Dados de 19\/12\/2026/)).toBeTruthy();
    expect(screen.getByText(/Grade aberta · #03/)).toBeTruthy();
    expect(
      screen.getByText("Engenharia de Segurança do Trabalho"),
    ).toBeTruthy();
  });

  it("does not guess a date it cannot read", () => {
    render(<SideBody {...side} collectedAt="ontem" />);
    expect(screen.getByText(/data desconhecida/)).toBeTruthy();
  });

  it("goes to the panel and lets the menu close", () => {
    const go = vi.fn();
    const onClose = vi.fn();
    render(<SideBody {...side} go={go} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Já cursei" }));
    expect(go).toHaveBeenCalledWith("start");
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
