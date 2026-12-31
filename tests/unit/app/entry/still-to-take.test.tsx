// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { renderPlanner as render } from "../../../fixtures/render-planner";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CatalogCourse } from "../../../../src/adapters/unb/catalog";
import { StillToTake } from "../../../../src/app/entry/still-to-take";
import type { Choices } from "../../../../src/app/planner/choices";
import {
  type Term,
  WorkspaceProvider,
  useWorkspace,
} from "../../../../src/app/planner/workspace";
import { FCTE, serve, spawn, term, withDegree } from "./world";

async function open(hash = "/", record?: object, using: Term = term) {
  window.localStorage.clear();
  if (record) {
    window.localStorage.setItem("gradear.transcript", JSON.stringify(record));
  }
  window.history.replaceState(null, "", hash);
  render(
    <WorkspaceProvider term={using} spawn={spawn}>
      <StillToTake />
    </WorkspaceProvider>,
  );
  await act(async () => undefined);
}

/** The term with what the catalogue says of courses nobody offers: only these, from 2022. */
function knowing(
  ...told: readonly (Partial<CatalogCourse> & { code: string })[]
): Term {
  return {
    ...term,
    catalog: {
      source: {
        title: "Componente Curricular",
        publisher: "Universidade de Brasília, Dados Abertos",
        url: "https://dados.unb.br/dataset/componente-curricular",
        license: "CC BY",
        equivalencesAt: "2022-03-28",
        verified: null,
      },
      courses: new Map([
        ...[...term.catalog.courses].map(
          ([code, course]) => [code, { ...course, prerequisites: [] }] as const,
        ),
        ...told.map(
          (course) =>
            [
              course.code,
              {
                name: course.code,
                unit: FCTE,
                equivalents: [],
                prerequisites: [],
                ...course,
              },
            ] as const,
        ),
      ]),
    },
  };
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
    expect(screen.getByText(/^Sem turma em 2027\.1/).textContent).toBe(
      "Sem turma em 2027.1, na lista de 19/12/2026: Disciplina Sem Oferta e Outra Sem Oferta.",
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

  it("names a version without a number by its term, never by the code of the data", async () => {
    serve(
      "file",
      withDegree("CURSO INVENTADO", [
        ["nf-curso-inventado-bacharelado-2019.2", "2019.2"],
      ]),
    );
    await open("/#m=curso-inventado-bacharelado-2019.2");
    expect(
      await screen.findByText(
        /Obrigatórias de Curso Inventado \(2019\.2 bacharelado\)/,
      ),
    ).toBeTruthy();
    expect(screen.getByText(/Currículo não confirmado/)).toBeTruthy();
    expect(document.body.innerHTML).not.toContain("nf-");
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
    expect(screen.getByText(/^Sem turma em 2027\.1/).textContent).toBe(
      "Sem turma em 2027.1, na lista de 19/12/2026: Disciplina Sem Oferta (abre 1).",
    );
  });

  describe("a course without a section that another one counts as", () => {
    const OLD = "FGA9998";
    const name = "Disciplina Antiga";
    const old = [OLD, "DISCIPLINA ANTIGA"] as const;
    const row = () => screen.getByText(name).closest("li") as HTMLElement;

    it("shows the other one with its sections, and says since when it counts", async () => {
      only(old);
      await open(
        "/#m=4120-1",
        undefined,
        knowing({ code: OLD, name, equivalents: [["FGA0146"]] }),
      );
      await list();
      expect(
        within(row()).getByText("FGA9998 · sem turma em 2027.1"),
      ).toBeTruthy();
      expect(
        within(row()).getByText(
          "Conta como ela, pela lista da UnB de 28/03/2022:",
        ),
      ).toBeTruthy();
      expect(
        within(row()).getByText(
          "Estruturas de Dados 1 · FGA0146 · Gama · 2 turmas",
        ),
      ).toBeTruthy();
      expect(semester("1º semestre").open).toBe(true);
      expect(
        screen.getByText(/· 0 com turma/, { selector: "span" }).textContent,
      ).toBe(" · 0 com turma · 1 com equivalente");
      // It can be taken, so it is not among the ones without a section.
      expect(screen.queryByText(/^Sem turma em/)).toBeNull();
      expect(screen.queryByText(/podem abrir depois/)).toBeNull();
    });

    it("keeps what counts as it right above, also when it opens others", async () => {
      only(old, [
        "FGA0108",
        "MATEMÁTICA DISCRETA 2",
        { prerequisites: [[OLD]] },
      ]);
      await open(
        "/#m=4120-1",
        undefined,
        knowing({ code: OLD, name, equivalents: [["FGA0146"]] }),
      );
      await list();
      expect(
        within(row()).getByRole("button", {
          name: `Abre 1 disciplina: ${name}`,
        }),
      ).toBeTruthy();
      const told = within(row()).getByText(/^Conta como ela/);
      expect(told.nextElementSibling?.textContent).toContain("FGA0146");
    });

    it("changes nothing until it is accepted, and takes it all back", async () => {
      only(old);
      await open(
        "/#m=4120-1",
        undefined,
        knowing({ code: OLD, name, equivalents: [["FGA0146"]] }),
      );
      await list();
      expect(window.location.hash).not.toMatch(/[dq]=/);
      fireEvent.click(
        screen.getByRole("button", { name: "Aceitar Estruturas de Dados 1" }),
      );
      expect(window.location.hash).toContain(`d=${OLD}`);
      expect(window.location.hash).toContain("q=FGA0146");
      expect(screen.getByText(/· 1 na lista/)).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", { name: "Tirar Estruturas de Dados 1" }),
      );
      expect(window.location.hash).not.toMatch(/[dq]=/);
    });

    it("keeps the course when another accepted one still counts as it", async () => {
      only(old);
      await open(
        "/#m=4120-1",
        undefined,
        knowing({ code: OLD, name, equivalents: [["FGA0146"], ["FGA0108"]] }),
      );
      await list();
      for (const each of ["Estruturas de Dados 1", "Matemática Discreta 2"]) {
        fireEvent.click(
          screen.getByRole("button", { name: `Aceitar ${each}` }),
        );
      }
      fireEvent.click(
        screen.getByRole("button", { name: "Tirar Estruturas de Dados 1" }),
      );
      expect(window.location.hash).toContain(`d=${OLD}`);
      expect(window.location.hash).toContain("q=FGA0108");
      expect(window.location.hash).not.toContain("FGA0146");
    });

    it("says the day it was checked on SIGAA instead of the list of 2022", async () => {
      only(old);
      await open(
        "/#m=4120-1",
        undefined,
        knowing({
          code: OLD,
          name,
          equivalents: [["FGA0146"]],
          equivalencesCheckedAt: "2026-12-29",
        }),
      );
      await list();
      expect(row().textContent).toContain("Conferida no SIGAA em 29/12/2026.");
      expect(within(row()).getByText("Conta como ela:")).toBeTruthy();
      expect(document.body.textContent).not.toContain("2022");
    });

    it("counts the sections of the accepted campus only", async () => {
      only(old);
      await open(
        "/#m=4120-1&c=gama",
        undefined,
        knowing({ code: OLD, name, equivalents: [["MAT0026"]] }),
      );
      await list();
      expect(
        within(row()).getByText("Cálculo 2 · MAT0026 · Gama · 2 turmas"),
      ).toBeTruthy();
    });

    it("tells of the other campus, and only takes it in when accepted", async () => {
      only(old);
      await open(
        "/#m=4120-1&c=gama",
        undefined,
        knowing({ code: OLD, name, equivalents: [["CIC0094"]] }),
      );
      await list();
      expect(row().textContent).toContain("Darcy Ribeiro · 3 turmas");
      expect(row().textContent).toContain(
        "Aceitar inclui Darcy Ribeiro na busca",
      );
      expect(window.location.hash).not.toContain("darcy");
      fireEvent.click(
        screen.getByRole("button", { name: "Aceitar Circuitos Digitais" }),
      );
      expect(window.location.hash).toContain("c=gama.darcy-ribeiro");
    });

    it("does not offer to accept two courses that only count together", async () => {
      only(old);
      await open(
        "/#m=4120-1&c=darcy-ribeiro",
        undefined,
        knowing({ code: OLD, name, equivalents: [["MAT0070", "MAT0071"]] }),
      );
      await list();
      expect(row().textContent).toContain("Só vale com as duas juntas");
      expect(screen.queryByRole("button", { name: /^Aceitar / })).toBeNull();
    });

    it("does not offer again what the student already took", async () => {
      only(old);
      await open(
        "/#m=4120-1",
        { passed: ["FGA0146"], direct: ["FGA0146"], pending: [], names: {} },
        knowing({
          code: OLD,
          name,
          equivalents: [["FGA0146"], ["FGA0108"]],
        }),
      );
      await list();
      expect(row().textContent).toContain("Você já cursou");
      expect(within(row()).queryByRole("button")).toBeNull();
    });

    it("does not count what was already taken, nor open the semester for it", async () => {
      only(old);
      await open(
        "/#m=4120-1",
        { passed: ["ZZZ0001"], direct: ["ZZZ0001"], pending: [], names: {} },
        knowing({ code: OLD, name, equivalents: [["ZZZ0001"]] }),
      );
      await list();
      expect(row().textContent).toContain("Você já cursou");
      expect(
        screen.getByText(/· 0 com turma/, { selector: "span" }).textContent,
      ).toBe(" · 0 com turma");
      expect(semester("1º semestre").open).toBe(false);
    });

    it.each([
      ["without a section", ["ZZZ0001"], /Sem turma neste período/],
      ["that asks for another", ["FGA0146"], /Antes, curse/],
      ["made of two", ["MAT0070", "MAT0071"], /Só vale com as duas juntas/],
      ["with no campus told", ["FGA0108"], /não dizem o campus/],
    ])(
      "says only that it was taken, of one %s",
      async (_, codes, contradiction) => {
        only(old);
        const using = knowing(
          { code: OLD, name, equivalents: [codes] },
          { code: "FGA0146", prerequisites: [["MAT0025"]] },
        );
        await open(
          "/#m=4120-1",
          { passed: codes, direct: codes, pending: [], names: {} },
          {
            ...using,
            offering: {
              ...using.offering,
              courses: using.offering.courses.map((course) =>
                course.code === "FGA0108"
                  ? {
                      ...course,
                      sections: course.sections.map((section) => ({
                        ...section,
                        campus: "unknown",
                      })),
                    }
                  : course,
              ),
            },
          },
        );
        await list();
        expect(row().textContent).toContain("Você já cursou");
        expect(row().textContent).not.toMatch(contradiction);
      },
    );

    it("sits one level under the title of the screen", async () => {
      only(old);
      await open(
        "/#m=4120-1",
        undefined,
        knowing({ code: OLD, name, equivalents: [["FGA0146"]] }),
      );
      const region = await list();
      expect(
        within(region).getByRole("heading", {
          level: 3,
          name: "Falta no seu curso",
        }),
      ).toBeTruthy();
      expect(
        within(region).getByRole("heading", { level: 4, name: /FGA0146/ }),
      ).toBeTruthy();
      expect(within(region).getAllByRole("heading", { level: 3 })).toHaveLength(
        1,
      );
    });

    describe("when it also counts as another course", () => {
      const other = {
        code: "FGA9997",
        name: "Disciplina Vizinha",
        equivalents: [["FGA0146"]],
      };
      const both = knowing(
        { code: OLD, name, equivalents: [["FGA0146"]] },
        other,
      );
      /** The course has sections of its own, so it does not live off the equivalent. */
      const offered = knowing(
        { code: OLD, name, equivalents: [["FGA0146"]] },
        { ...other, code: "FGA0108" },
      );
      const button = (told: string, of = name) =>
        within(screen.getByText(of).closest("li") as HTMLElement).getByRole(
          "button",
          { name: `${told} Estruturas de Dados 1` },
        );
      /** The codes on the list, in the address. */
      const wanted = () =>
        (/[#&]d=([^&]*)/.exec(window.location.hash)?.[1] ?? "")
          .split(",")
          .filter(Boolean)
          .map((each) => each.replace("~", ""))
          .sort();

      it("puts the touched course on the list, also when the other is there", async () => {
        only(old);
        await open(`/#m=4120-1&d=${other.code}`, undefined, both);
        await list();
        fireEvent.click(button("Aceitar"));
        expect(wanted()).toEqual([other.code, OLD]);
        expect(window.location.hash).toContain("q=FGA0146");
      });

      it("takes back only the touched course when the other lives off it", async () => {
        only(old, [other.code, "DISCIPLINA VIZINHA"]);
        await open("/#m=4120-1", undefined, both);
        await list();
        fireEvent.click(button("Aceitar"));
        expect(wanted()).toEqual([OLD]);
        // Accepted for the other one, it was not touched here yet.
        fireEvent.click(button("Aceitar", other.name));
        expect(wanted()).toEqual([other.code, OLD]);
        fireEvent.click(button("Tirar"));
        expect(wanted()).toEqual([other.code]);
        expect(window.location.hash).toContain("q=FGA0146");
        expect(button("Tirar", other.name)).toBeTruthy();
        expect(button("Aceitar")).toBeTruthy();
      });

      it("takes it all back when the other has sections of its own", async () => {
        only(old);
        await open("/#m=4120-1&d=FGA0108", undefined, offered);
        await list();
        fireEvent.click(button("Aceitar"));
        expect(wanted()).toEqual(["FGA0108", OLD]);
        fireEvent.click(button("Tirar"));
        expect(wanted()).toEqual(["FGA0108"]);
        expect(window.location.hash).not.toContain("q=");
      });

      it("names the other one once, wanted and pending at the same time", async () => {
        only(old);
        await open(
          `/#m=4120-1&d=${other.code}`,
          { passed: [], pending: [other.code], names: {} },
          both,
        );
        await list();
        expect(row().textContent).toContain(
          "Vale por Disciplina Antiga e Disciplina Vizinha.",
        );
      });
    });
  });

  describe("a course without a section and with none to take its place", () => {
    const notice = () => screen.queryAllByText(/podem abrir depois/);
    const equivalences = () => screen.queryAllByText(/de 28\/03\/2022/);
    const link = (name: string) =>
      screen.getByRole("link", { name }).getAttribute("href");

    it("says the day of the list and where to check, once for the whole screen", async () => {
      only(
        ["FGA9997", "SEM OFERTA UM"],
        ["FGA9998", "SEM OFERTA DOIS", { suggestedTerm: 2 }],
      );
      await open("/#m=4120-1", undefined, knowing());
      await list();
      expect(screen.getAllByText(/^Sem turma em 2027\.1/)).toHaveLength(2);
      expect(notice()).toHaveLength(1);
      expect(notice()[0].textContent).toBe(
        "As turmas vêm da lista do SIGAA de 19/12/2026, e outras podem abrir depois: confira as turmas no SIGAA.",
      );
      expect(link("confira as turmas no SIGAA")).toBe(
        "https://sigaa.unb.br/sigaa/public/turmas/listar.jsf",
      );
    });

    it("says once that the equivalences are from 2022 when nobody checked them", async () => {
      only(
        ["FGA9997", "SEM OFERTA UM"],
        ["FGA9998", "SEM OFERTA DOIS", { suggestedTerm: 2 }],
      );
      await open("/#m=4120-1", undefined, knowing());
      await list();
      expect(equivalences()).toHaveLength(1);
      expect(equivalences()[0].textContent).toBe(
        "As equivalências que ainda não conferimos no SIGAA são de uma lista da UnB de 28/03/2022 e podem ter mudado: veja no SIGAA se outra disciplina é aceita no lugar.",
      );
      expect(link("veja no SIGAA se outra disciplina é aceita no lugar")).toBe(
        "https://sigaa.unb.br/sigaa/public/componentes/busca_componentes.jsf",
      );
    });

    it("does not say it when all of them were checked on SIGAA", async () => {
      only(["FGA9998", "SEM OFERTA"]);
      await open(
        "/#m=4120-1",
        undefined,
        knowing({ code: "FGA9998", equivalencesCheckedAt: "2026-12-21" }),
      );
      await list();
      expect(notice()).toHaveLength(1);
      expect(equivalences()).toHaveLength(0);
    });

    it("still says it when only one of them was checked", async () => {
      only(["FGA9997", "SEM OFERTA UM"], ["FGA9998", "SEM OFERTA DOIS"]);
      await open(
        "/#m=4120-1",
        undefined,
        knowing({ code: "FGA9998", equivalencesCheckedAt: "2026-12-21" }),
      );
      await list();
      expect(equivalences()).toHaveLength(1);
    });

    it("treats an equivalent without a section as none", async () => {
      only(["FGA9998", "SEM OFERTA"]);
      await open(
        "/#m=4120-1",
        undefined,
        knowing({ code: "FGA9998", equivalents: [["ZZZ0001"]] }),
      );
      await list();
      expect(screen.getByText(/^Sem turma em 2027\.1/)).toBeTruthy();
      expect(screen.queryByText(/Conta como ela/)).toBeNull();
      expect(notice()).toHaveLength(1);
      expect(equivalences()).toHaveLength(1);
    });

    it("says nothing of it when every course has a section", async () => {
      only(["FGA0146", "ESTRUTURAS DE DADOS 1"]);
      await open("/#m=4120-1", undefined, knowing());
      await list();
      expect(notice()).toHaveLength(0);
      expect(equivalences()).toHaveLength(0);
    });

    it("says it too when only the transcript tells what is pending", async () => {
      only(["FGA9998", "SEM OFERTA"]);
      await open(
        "/",
        { passed: [], pending: ["FGA9998"], names: {} },
        knowing(),
      );
      await list();
      expect(notice()).toHaveLength(1);
    });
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
