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
import {
  ProfessorsPanel,
  hasChoice,
} from "../../../../src/app/professors/professors-panel";
import type { ProfessorChoices } from "../../../../src/planner/professors";

const workspace = vi.hoisted(() => ({
  current: {} as Record<string, unknown>,
}));
vi.mock("../../../../src/app/planner/workspace", () => ({
  useWorkspace: () => workspace.current,
}));
afterEach(cleanup);

const section = (course: string, id: string, ...professors: string[]) => ({
  course,
  id,
  campus: "gama",
  room: null,
  seats: null,
  professors,
  ...parseMeetingTimes("24M12"),
});
const course = (code: string, ...sections: ReturnType<typeof section>[]) => ({
  code,
  credits: 4,
  sections,
});
const maths = course(
  "MAT0025",
  section("MAT0025", "01", "ANA LIMA"),
  section("MAT0025", "02", "BIA SOUZA"),
  section("MAT0025", "03", "CAIO REIS"),
);

function setup(
  candidates: ReturnType<typeof course>[] = [maths],
  professors: ProfessorChoices = {},
  published = true,
) {
  const spies = { choose: vi.fn(), go: vi.fn() };
  const said = {
    text: "explica bem.",
    stance: "positive",
    aspect: "teaching",
    count: 2,
    latest: "2026-03",
  };
  workspace.current = {
    request: candidates.length > 0 ? { candidates } : null,
    names: new Map([
      ["MAT0025", "Cálculo 1"],
      ["FGA0001", "Física 1"],
    ]),
    looks: new Map(),
    title: { current: null },
    reviews: {
      ratings: new Map([
        ["ANA LIMA", { value: 0.9, reviews: 6 }],
        ["BIA SOUZA", { value: 0.5, reviews: 4 }],
      ]),
      of: () => [],
      opinions: (_: string, name: string) =>
        name === "ANA LIMA" ? [said] : [],
    },
    reviewsPublished: published,
    choices: { professors },
    ...spies,
  };
  render(<ProfessorsPanel />);
  return spies;
}
const of = (name: string) => within(screen.getByRole("group", { name }));

describe("the step of the professors", () => {
  it("is left with one touch, and says it is optional", () => {
    const { go } = setup();
    expect(
      screen.getByRole("heading", { name: "Tem preferência de docente?" }),
    ).toBeTruthy();
    expect(screen.getByText(/Opcional/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Pular/ }));
    expect(go).toHaveBeenCalledWith("guide");
  });

  it("shows what is said of each one, with three states", () => {
    const { choose } = setup();
    expect(screen.getByText(/“Explica bem”/)).toBeTruthy();
    expect(screen.getByText("nota 90% (6 avaliações)")).toBeTruthy();
    const ana = of("Ana Lima");
    expect(
      ana
        .getByRole("button", { name: "Tanto faz" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(ana.getByRole("button", { name: "Quero" }));
    expect(choose).toHaveBeenLastCalledWith({
      professors: { MAT0025: { "ANA LIMA": "want" } },
    });
    fireEvent.click(ana.getByRole("button", { name: "Evitar" }));
    expect(choose).toHaveBeenLastCalledWith({
      professors: { MAT0025: { "ANA LIMA": "avoid" } },
    });
    expect(screen.queryByText(/O link desta página/)).toBeNull();
  });

  it("does not say that the professor is to be defined when the marked hours took every section", () => {
    setup([maths, course("FGA0001")]);
    const physics = screen.getByRole("region", { name: "Física 1" });
    expect(physics.textContent).toContain(
      "Sem turma nos horários em que você pode.",
    );
    expect(physics.textContent).not.toContain("Docente a definir");
  });

  it("counts the reviews of who has no rating and no sentence to read", () => {
    setup([
      course(
        "FGA0001",
        section("FGA0001", "01", "DORA NUNES"),
        section("FGA0001", "02", "ENZO PRADO"),
      ),
    ]);
    cleanup();
    const counted = { count: 1, teaching: null, recommend: null };
    workspace.current.reviews = {
      ratings: new Map(),
      of: (_: string, name: string) => (name === "DORA NUNES" ? [counted] : []),
      opinions: () => [],
    };
    render(<ProfessorsPanel />);
    const card = (name: string) => of(name).getByText("Quero").closest("li");
    expect(card("Dora Nunes")?.textContent).toContain(
      "1\u00a0avaliação, ainda sem nota",
    );
    expect(card("Enzo Prado")?.textContent).toContain("sem avaliação");
    expect(screen.queryByText(/relatos/)).toBeNull();
  });

  it("puts who has no review apart, open when one of them is chosen", () => {
    setup();
    const apart = screen
      .getByText("Mais 1 ainda sem avaliação")
      .closest("details") as HTMLDetailsElement;
    expect(within(apart).getByText("Caio Reis")).toBeTruthy();
    expect(apart.open).toBe(false);
    cleanup();
    setup([maths], { MAT0025: { "CAIO REIS": "avoid" } });
    expect(
      screen.getByText("Mais 1 ainda sem avaliação").closest("details")?.open,
    ).toBe(true);
  });

  it("counts the choices and goes on to the schedules", () => {
    const { go } = setup([maths], {
      MAT0025: { "ANA LIMA": "want", "BIA SOUZA": "avoid" },
      // Of a course that left the list: it is kept, and not counted.
      FGA0001: { DORA: "avoid" },
    });
    expect(screen.getByRole("status").textContent).toBe("1 quero · 1 evitar");
    expect(screen.queryByRole("button", { name: /^Pular/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Achar minha grade/ }));
    expect(go).toHaveBeenCalledWith("guide");
  });

  it("warns when everyone in a course is avoided, and blocks nothing", () => {
    const all = {
      "ANA LIMA": "avoid",
      "BIA SOUZA": "avoid",
      "CAIO REIS": "avoid",
    } as const;
    setup([maths], { MAT0025: all });
    expect(
      screen.getByText(/Você evitou todos os docentes desta disciplina/),
    ).toBeTruthy();
    cleanup();
    // One section still has nobody: there is a way without them.
    setup([course("MAT0025", ...maths.sections, section("MAT0025", "04"))], {
      MAT0025: all,
    });
    expect(screen.queryByText(/Você evitou todos/)).toBeNull();
    expect(
      screen.getByText("1 turma com docente a definir conta como “tanto faz”."),
    ).toBeTruthy();
  });

  it("marks who is rated 80% or more, never who was avoided", () => {
    const { choose } = setup([maths], {
      FGA0001: { DORA: "avoid" },
      MAT0025: { "BIA SOUZA": "avoid" },
    });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Marcar “Quero” em quem tem nota 80% ou mais",
      }),
    );
    expect(choose).toHaveBeenCalledWith({
      professors: {
        FGA0001: { DORA: "avoid" },
        MAT0025: { "BIA SOUZA": "avoid", "ANA LIMA": "want" },
      },
    });
    expect(screen.getByText(/O link desta página leva também/)).toBeTruthy();
    cleanup();
    const again = setup([maths], { MAT0025: { "ANA LIMA": "avoid" } });
    expect(
      screen.queryByRole("button", { name: /^Marcar “Quero”/ }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Limpar escolhas" }));
    expect(again.choose).toHaveBeenCalledWith({ professors: {} });
  });

  it("offers the names without ratings while they are kept off the site", () => {
    setup([maths], {}, false);
    expect(screen.queryByText(/nota 90%/)).toBeNull();
    expect(screen.queryByText(/Explica bem/)).toBeNull();
    expect(
      screen.queryByRole("button", { name: /^Marcar “Quero”/ }),
    ).toBeNull();
    expect(screen.getByRole("group", { name: "Ana Lima" })).toBeTruthy();
  });

  it("says when a course leaves nothing to choose", () => {
    const one = course("FGA0001", section("FGA0001", "01", "DORA DIAS"));
    const none = course("FGA0002", section("FGA0002", "01"));
    setup([maths, one, none]);
    expect(screen.getByText("Só Dora Dias: nada a escolher.")).toBeTruthy();
    expect(screen.getByText("Docente a definir.")).toBeTruthy();
    expect(hasChoice([one, none])).toBe(false);
    expect(hasChoice([maths])).toBe(true);
    // One name and a section without any: avoiding the name changes the order.
    expect(
      hasChoice([course("FGA0001", ...one.sections, section("FGA0001", "02"))]),
    ).toBe(true);
    expect(hasChoice(undefined)).toBe(false);
  });

  it("lets go of who was marked even when nobody else is left", () => {
    const one = course("FGA0001", section("FGA0001", "01", "DORA DIAS"));
    const { choose } = setup([one], { FGA0001: { "DORA DIAS": "avoid" } });
    fireEvent.click(of("Dora Dias").getByRole("button", { name: "Tanto faz" }));
    expect(choose).toHaveBeenCalledWith({ professors: {} });
  });

  it("clears choices of a course that is not on the screen", () => {
    const { choose } = setup([maths], { FGA0001: { "DORA DIAS": "avoid" } });
    fireEvent.click(screen.getByRole("button", { name: "Limpar escolhas" }));
    expect(choose).toHaveBeenCalledWith({ professors: {} });
  });

  it("changes nothing when the choice is the same, and the shortcut leaves when done", () => {
    const { choose } = setup([maths], { MAT0025: { "ANA LIMA": "want" } });
    fireEvent.click(of("Ana Lima").getByRole("button", { name: "Quero" }));
    expect(choose).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /80%/ })).toBeNull();
  });

  it("asks for a course first", () => {
    const { go } = setup([]);
    fireEvent.click(
      screen.getByRole("button", { name: "Escolher disciplinas" }),
    );
    expect(go).toHaveBeenCalledWith("courses");
  });
});
