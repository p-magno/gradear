// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { StillToTake } from "../../../../src/app/entry/still-to-take";
import type { Choices } from "../../../../src/app/planner/choices";
import {
  WorkspaceProvider,
  useWorkspace,
} from "../../../../src/app/planner/workspace";
import { FCTE, serve, spawn, term } from "./world";

async function open(hash = "/", record?: object) {
  window.localStorage.clear();
  if (record) {
    window.localStorage.setItem("gradear.transcript", JSON.stringify(record));
  }
  window.history.replaceState(null, "", hash);
  render(
    <WorkspaceProvider term={term} spawn={spawn}>
      <StillToTake />
    </WorkspaceProvider>,
  );
  await act(async () => undefined);
}

beforeEach(() => serve("file"));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  window.localStorage.clear();
  window.history.replaceState(null, "", "/");
});

function Touch({ change, name }: { change: Partial<Choices>; name: string }) {
  const { choose } = useWorkspace();
  return <button onClick={() => choose(change)}>{name}</button>;
}
function Accept({ campuses }: { campuses: string[] }) {
  const { chooseCampuses } = useWorkspace();
  return <button onClick={() => chooseCampuses(campuses)}>aceitar</button>;
}

const list = () => screen.findByRole("region", { name: "Falta no seu curso" });
const semester = (name: string) =>
  screen
    .getByText(name, { selector: "summary", exact: false })
    .closest("details") as HTMLDetailsElement;
const want = (name: string) =>
  screen.getByRole("button", { name: `Quero pegar ${name}` });

/** A curriculum made up for one case: each course as given. */
function only(...courses: readonly (readonly [string, string, object?])[]) {
  const file = {
    sample: true,
    curricula: [
      {
        degree: "ENGENHARIA DE SOFTWARE",
        code: "4120/1",
        confidence: "official",
        courses: courses.map(([code, name, more]) => ({
          code,
          name,
          hours: 60,
          suggestedTerm: 1,
          mandatory: true,
          unit: FCTE,
          prerequisites: [],
          equivalents: [],
          ...more,
        })),
      },
    ],
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => ({ ok: true, status: 200, json: async () => file })),
  );
}

describe("StillToTake", () => {
  it("lists what is left by semester, the next two open", async () => {
    await open("/#m=6360-2");
    await list();
    const all = [...document.querySelectorAll("details > summary")].map(
      (summary) => summary.textContent,
    );
    expect(all[0]).toMatch(/^1º semestre · \d+ com turma$/);
    expect(all[1]).toMatch(/^2º semestre · \d+ com turma$/);
    expect(semester("1º semestre").open).toBe(true);
    expect(semester("2º semestre").open).toBe(true);
    // No optional course of the sample has a section: no list of them.
    expect(screen.queryByText("Optativas do curso")).toBeNull();
  });

  it("keeps the optional courses with a section apart and closed", async () => {
    only(
      ["FGA0313", "REQUISITOS DE SOFTWARE"],
      ["FGA0146", "ESTRUTURAS DE DADOS 1", { mandatory: false }],
      ["FGA9999", "OPTATIVA SEM OFERTA", { mandatory: false }],
    );
    await open("/#m=4120-1");
    await list();
    const optional = semester("Optativas do curso");
    expect(optional.open).toBe(false);
    expect(within(optional).getAllByRole("button")).toHaveLength(1);
    expect(optional.textContent).not.toContain("Sem Oferta");
  });

  it("leaves out what was passed", async () => {
    await open("/#m=6360-2", {
      passed: ["MAT0025"],
      pending: [],
      names: {},
    });
    await list();
    expect(screen.queryByText("Cálculo 1")).toBeNull();
  });

  it("adds a course only when touched, counts it, and takes it off", async () => {
    await open("/#m=6360-2");
    await list();
    expect(window.location.hash).not.toContain("d=");
    const button = want("Matemática Discreta 2");
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(button.textContent).toBe("Quero pegar");
    fireEvent.click(button);
    expect(window.location.hash).toContain("d=FGA0108");
    expect(button.getAttribute("aria-pressed")).toBe("true");
    expect(button.textContent).toBe("✓ Na lista");
    expect(screen.getByText(/· 1 na lista/)).toBeTruthy();
    fireEvent.click(button);
    expect(window.location.hash).not.toContain("FGA0108");
  });

  it("keeps the final project out of the week, with no button and not called without a section", async () => {
    await open("/#m=6360-2");
    await list();
    const out = screen
      .getByText(/^Fora da grade de horários ·/)
      .closest("details") as HTMLDetailsElement;
    expect(out.open).toBe(false);
    expect(out.textContent).toContain("Trabalho de Conclusão de Curso 1");
    expect(out.textContent).toContain("não abrem turma");
    expect(within(out).queryByRole("button")).toBeNull();
    expect(screen.getByText(/^Sem turma em/).textContent).not.toContain(
      "Conclusão",
    );
  });

  it("puts what has no section in one line without a button", async () => {
    only(
      ["FGA9998", "DISCIPLINA SEM OFERTA"],
      ["FGA9999", "OUTRA SEM OFERTA"],
      ["FGA0146", "ESTRUTURAS DE DADOS 1"],
    );
    await open("/#m=4120-1");
    await list();
    expect(screen.getByText(/^Sem turma em 2027\.1:/).textContent).toBe(
      "Sem turma em 2027.1: Disciplina Sem Oferta e Outra Sem Oferta.",
    );
    expect(
      screen.getAllByRole("button", { name: /^Quero pegar/ }),
    ).toHaveLength(1);
  });

  it("does not call without a section the course of a unit that is not loaded", async () => {
    only(["LET0001", "ESTUDOS LITERÁRIOS", { unit: "INSTITUTO DE LETRAS" }]);
    await open("/#m=4120-1");
    await list();
    expect(
      screen.getByText(/^Ainda não sabemos se tem turma \(confira no SIGAA\):/),
    ).toBeTruthy();
    expect(screen.queryByText(/Sem turma em/)).toBeNull();
    expect(screen.queryByRole("button", { name: /^Quero pegar/ })).toBeNull();
  });

  it("says where the only section is, and offers to accept that campus", async () => {
    only(["FGA0146", "ESTRUTURAS DE DADOS 1"]);
    await open("/#m=4120-1&c=darcy-ribeiro");
    await list();
    expect(screen.getByText(/turma só em Gama/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Quero pegar/ })).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Aceitar turmas de outro campus" }),
    );
    expect(window.location.hash).toContain("s=campus");
  });

  it("asks for the course when it does not know it, adding nothing", async () => {
    await open();
    expect(
      screen.getByRole("heading", {
        name: "Quer ver o que falta no seu curso?",
      }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Quero pegar/ })).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Dizer o que já cursei" }),
    );
    expect(window.location.hash).toContain("s=inicio");
  });

  it("lists what the transcript says is pending when its curriculum is unknown", async () => {
    await open("/", {
      passed: ["FGA0157"],
      pending: ["FGA0146", "FGA0157", "ZZZ9999"],
      names: {},
    });
    await list();
    const buttons = screen.getAllByRole("button", { name: /^Quero pegar/ });
    expect(buttons).toHaveLength(1);
    expect(buttons[0].getAttribute("aria-pressed")).toBe("false");
    // Nobody says which unit gives it: that is not the same as having no section.
    expect(
      screen.getByText(/^Ainda não sabemos se tem turma .*ZZZ9999/),
    ).toBeTruthy();
    expect(screen.queryByText(/Sem turma em/)).toBeNull();
    expect(window.location.hash).not.toContain("d=");
    fireEvent.click(buttons[0]);
    expect(window.location.hash).toContain("d=FGA0146");
  });

  it("warns about a curriculum nobody confirmed, and marks the sample", async () => {
    only(["MAT0026", "CÁLCULO 2"]);
    await open("/#m=4120-1");
    await list();
    expect(screen.getByText("matrizes de exemplo")).toBeTruthy();
    expect(screen.queryByText(/Currículo não confirmado/)).toBeNull();
    cleanup();
    only(["MAT0026", "CÁLCULO 2"]);
    const answer = await (await fetch("/data/curricula.json")).json();
    answer.curricula[0].confidence = "unconfirmed";
    vi.stubGlobal("fetch", async () => ({
      ok: true,
      json: async () => answer,
    }));
    await open("/#m=4120-1");
    await list();
    expect(screen.getByText(/Currículo não confirmado/)).toBeTruthy();
  });

  it("counts only the sections at the accepted campuses", async () => {
    only(["MAT0026", "CÁLCULO 2"]);
    await open("/#m=4120-1&c=gama");
    await list();
    const gama = term.offering.courses
      .find((c) => c.code === "MAT0026")!
      .sections.filter((s) => s.campus === "gama").length;
    expect(
      screen.getByText(new RegExp(`^MAT0026 · ${gama} turmas?$`)),
    ).toBeTruthy();
  });

  describe("the campus of the degree", () => {
    /** The first course is only at Darcy, the second at Gama and at Darcy. */
    const moved = {
      ...term,
      offering: {
        ...term.offering,
        courses: term.offering.courses.map((course) =>
          course.code === "FGA0146" || course.code === "MAT0026"
            ? {
                ...course,
                sections: course.sections.map((section, i) => ({
                  ...section,
                  campus:
                    course.code === "MAT0026" && i === 0
                      ? "gama"
                      : "darcy-ribeiro",
                })),
              }
            : course,
        ),
      },
    };
    async function openMoved(hash: string, record?: object) {
      window.localStorage.clear();
      if (record) {
        window.localStorage.setItem(
          "gradear.transcript",
          JSON.stringify(record),
        );
      }
      window.history.replaceState(null, "", hash);
      render(
        <WorkspaceProvider term={moved} spawn={spawn}>
          <StillToTake />
          <Touch change={{ curriculum: "6360/2" }} name="corrigir" />
        </WorkspaceProvider>,
      );
      await list();
      // The campus goes to the address in an effect, right after the list is on the screen.
      await act(async () => undefined);
    }
    const letters = () =>
      only(["FGA0146", "ESTRUTURAS DE DADOS 1"], ["MAT0026", "CÁLCULO 2"]);

    it("shows the sections of a degree given at Darcy with nothing to accept", async () => {
      letters();
      await openMoved("/", {
        passed: ["ZZZ0001"],
        pending: ["FGA0146"],
        names: {},
        curriculum: "4120/1",
      });
      expect(want("Estruturas de Dados 1")).toBeTruthy();
      expect(screen.queryByText(/turma só em/)).toBeNull();
      expect(window.location.hash).toContain("c=darcy-ribeiro");
    });

    it("keeps the campuses the student or the link decided", async () => {
      letters();
      await openMoved("/#m=4120-1&c=gama");
      expect(screen.getByText(/turma só em Darcy Ribeiro/)).toBeTruthy();
      expect(window.location.hash).toContain("c=gama");
    });

    it("lets go of a section pinned where the degree is not", async () => {
      letters();
      const [first] = moved.offering.courses.find(
        (c) => c.code === "MAT0026",
      )!.sections;
      await openMoved(`/#d=MAT0026&m=4120-1&f=MAT0026-${first.id}`);
      expect(window.location.hash).toContain("c=darcy-ribeiro");
      expect(window.location.hash).not.toContain("f=");
    });

    async function twoDegrees() {
      letters();
      const both = await (await fetch("/data/curricula.json")).json();
      both.curricula.push({
        ...both.curricula[0],
        degree: "ENGENHARIA",
        code: "6360/2",
        courses: [
          { ...both.curricula[0].courses[0], code: "FGA0313", name: "REQ" },
        ],
      });
      vi.stubGlobal("fetch", async () => ({
        ok: true,
        json: async () => both,
      }));
    }
    it("follows the degree when the student corrects it", async () => {
      await twoDegrees();
      await openMoved("/#m=4120-1");
      expect(window.location.hash).toContain("c=darcy-ribeiro");
      fireEvent.click(screen.getByText("corrigir"));
      expect(window.location.hash).toContain("c=gama");
      expect(window.location.hash).not.toContain("darcy");
    });

    it("writes the campus of who told no degree, so the link opens the same", async () => {
      letters();
      window.localStorage.clear();
      window.history.replaceState(null, "", "/");
      render(
        <WorkspaceProvider term={moved} spawn={spawn}>
          <Touch change={{ panel: "courses" }} name="só a tela" />
          <Touch
            change={{ wanted: [{ code: "MAT0026", required: true }] }}
            name="uma disciplina"
          />
        </WorkspaceProvider>,
      );
      fireEvent.click(screen.getByText("só a tela"));
      expect(window.location.hash).not.toContain("c=");
      fireEvent.click(screen.getByText("uma disciplina"));
      expect(window.location.hash).toContain("c=gama");
    });

    it("follows the degree told after the first courses were chosen", async () => {
      letters();
      window.localStorage.clear();
      window.history.replaceState(null, "", "/");
      renderCourseButtons();
      fireEvent.click(screen.getByText("adicionar"));
      expect(location.hash).toContain("c=gama");
      await act(async () => {
        fireEvent.click(screen.getByText("curso"));
      });
      expect(location.hash).toContain("c=darcy-ribeiro");
    });

    function renderCourseButtons() {
      render(
        <WorkspaceProvider term={moved} spawn={spawn}>
          <Touch
            change={{ wanted: [{ code: "MAT0026", required: true }] }}
            name="adicionar"
          />
          <Touch change={{ curriculum: "4120/1" }} name="curso" />
        </WorkspaceProvider>,
      );
    }

    it.each(["link", "storage"])(
      "keeps Gama from %s when a degree is added",
      async (source) => {
        letters();
        const hash = "#d=MAT0026&c=gama";
        if (source === "storage") localStorage.setItem("gradear.choices", hash);
        else history.replaceState(null, "", hash);
        renderCourseButtons();
        await act(async () => {
          fireEvent.click(screen.getByText("curso"));
        });
        expect(location.hash).toContain("c=gama");
      },
    );

    it("keeps a link campus even when it matched the first degree", async () => {
      await twoDegrees();
      await openMoved("/#m=4120-1&c=darcy-ribeiro");
      fireEvent.click(screen.getByText("corrigir"));
      expect(location.hash).toContain("c=darcy-ribeiro");
    });

    it.each(["missing", "no sections"])(
      "writes Gama when the curriculum gives no campus (%s)",
      async (reason) => {
        if (reason === "missing") serve("missing");
        else only(["ZZZ9999", "SEM OFERTA"]);
        history.replaceState(null, "", "/#m=4120-1");
        renderCourseButtons();
        await act(async () => undefined);
        fireEvent.click(screen.getByText("adicionar"));
        expect(location.hash).toContain("c=gama");
      },
    );

    it("leaves the campus open while the degree is still being read", async () => {
      vi.stubGlobal("fetch", () => new Promise(() => undefined));
      window.localStorage.clear();
      window.history.replaceState(null, "", "/#m=4120-1");
      render(
        <WorkspaceProvider term={moved} spawn={spawn}>
          <Touch
            change={{ wanted: [{ code: "MAT0026", required: true }] }}
            name="uma disciplina"
          />
        </WorkspaceProvider>,
      );
      fireEvent.click(screen.getByText("uma disciplina"));
      expect(window.location.hash).toContain("d=MAT0026");
      expect(window.location.hash).not.toContain("c=");
    });

    it("does not change a campus the student marked, even with another degree", async () => {
      letters();
      window.localStorage.clear();
      window.history.replaceState(null, "", "/");
      render(
        <WorkspaceProvider term={moved} spawn={spawn}>
          <Accept campuses={["gama"]} />
          <Touch change={{ curriculum: "4120/1" }} name="curso" />
        </WorkspaceProvider>,
      );
      fireEvent.click(screen.getByText("aceitar"));
      await act(async () => {
        fireEvent.click(screen.getByText("curso"));
      });
      expect(window.location.hash).toContain("c=gama");
      expect(window.location.hash).not.toContain("darcy");
    });
  });

  it("does not offer a pending course that only another campus has", async () => {
    await open("/#c=darcy-ribeiro", {
      passed: [],
      pending: ["FGA0146"],
      names: {},
    });
    await list();
    expect(screen.queryByRole("button", { name: /^Quero pegar/ })).toBeNull();
    expect(screen.getByText(/turma só em Gama/)).toBeTruthy();
  });

  it("keeps a pending final project out of the week, with no curriculum", async () => {
    await open("/", {
      passed: [],
      pending: ["FGA0146", "ZZZ0001"],
      names: { ZZZ0001: "TRABALHO DE CONCLUSÃO DE CURSO 1" },
    });
    await list();
    const out = screen
      .getByText(/^Fora da grade de horários ·/)
      .closest("details") as HTMLElement;
    expect(out.textContent).toMatch(/Trabalho de Conclusão/i);
    expect(screen.queryByText(/Sem turma em/)).toBeNull();
  });

  it("corrects the course or the list on the screen of what was passed", async () => {
    await open("/#m=6360-2");
    await list();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Corrigir o curso ou o que já cursei",
      }),
    );
    expect(window.location.hash).toContain("s=curso");
  });

  it("tells how many courses each one opens, and names them on a touch", async () => {
    only(
      ["FGA0108", "MATEMÁTICA DISCRETA 2"],
      ["MAT0026", "CÁLCULO 2", { prerequisites: [["FGA0108"]] }],
      ["FGA9001", "CÁLCULO 3", { prerequisites: [["MAT0026"]] }],
      ["FGA0146", "ESTRUTURAS DE DADOS 1"],
    );
    await open("/#m=4120-1");
    const region = await list();
    const button = screen.getByRole("button", {
      name: "Abre 2 disciplinas: Matemática Discreta 2",
    });
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByText(/Abre já/)).toBeNull();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByText("Abre já:").parentElement?.textContent).toBe(
      "Abre já: Cálculo 2",
    );
    expect(screen.getByText(/^Vem depois/).parentElement?.textContent).toBe(
      "Vem depois, com outras no caminho: Cálculo 3",
    );
    fireEvent.click(button);
    expect(screen.queryByText(/Abre já/)).toBeNull();
    // One course is one; the one that opens nothing says nothing.
    expect(
      screen.getByRole("button", { name: "Abre 1 disciplina: Cálculo 2" }),
    ).toBeTruthy();
    expect(within(region).getAllByText(/^Abre \d/)).toHaveLength(2);
  });

  it("tells it too of a course without a section, in its line", async () => {
    only(
      ["FGA9998", "DISCIPLINA SEM OFERTA"],
      ["FGA0146", "ESTRUTURAS DE DADOS 1", { prerequisites: [["FGA9998"]] }],
    );
    await open("/#m=4120-1");
    await list();
    expect(screen.getByText(/^Sem turma em 2027\.1:/).textContent).toBe(
      "Sem turma em 2027.1: Disciplina Sem Oferta (abre 1).",
    );
  });

  it("counts only what is still left", async () => {
    only(
      ["MAT0025", "CÁLCULO 1"],
      ["MAT0026", "CÁLCULO 2", { prerequisites: [["MAT0025", "FGA0146"]] }],
      ["FGA0146", "ESTRUTURAS DE DADOS 1"],
    );
    await open("/#m=4120-1", {
      passed: ["MAT0025"],
      direct: ["MAT0025"],
      pending: [],
      names: {},
    });
    await list();
    fireEvent.click(
      screen.getByRole("button", {
        name: "Abre 1 disciplina: Estruturas de Dados 1",
      }),
    );
    expect(screen.getByText("Abre já:")).toBeTruthy();
    expect(screen.queryByText(/^Vem depois/)).toBeNull();
  });

  it("says it is loading before the curricula arrive", () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise(() => undefined)),
    );
    render(
      <WorkspaceProvider term={term} spawn={spawn}>
        <StillToTake />
      </WorkspaceProvider>,
    );
    expect(screen.getByRole("status").textContent).toMatch(/Carregando/);
  });
});
