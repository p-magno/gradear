// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { readCatalog } from "../../../../src/adapters/unb/catalog";
import { readOffering } from "../../../../src/adapters/unb/offering";
import { readReviews } from "../../../../src/adapters/unb/reviews";
import { DegreePanel } from "../../../../src/app/entry/degree-panel";
import { Start } from "../../../../src/app/entry/start";
import { Planner } from "../../../../src/app/planner/planner";
import { WorkspaceProvider } from "../../../../src/app/planner/workspace";
import { type PlanRequest, plan } from "../../../../src/planner/plan";

const sampleOf = (name: string) =>
  JSON.parse(readFileSync(`data/sample/${name}.json`, "utf8"));
const FCTE = "FACULDADE DE CIÊNCIAS E TECNOLOGIAS EM ENGENHARIA";
// Only the FCTE is in the offering, as in the real data: the other units are not loaded yet.
const rawOffering = sampleOf("offering");
const withUnits = {
  ...rawOffering,
  courses: rawOffering.courses.map((course: object) => ({
    ...course,
    unit: FCTE,
  })),
};
const offering = readOffering(withUnits);
const term = {
  offering,
  catalog: readCatalog({ offering: withUnits }),
  reviews: readReviews([sampleOf("reviews-undb")]),
  reviewsPublished: true,
  sample: true,
};
const unitOf = (code: string) =>
  code.startsWith("MAT") ? "INSTITUTO DE MATEMÁTICA" : FCTE;
const curricula = {
  sample: true,
  curricula: readdirSync("data/sample/curriculum").map((name) => {
    const file = JSON.parse(
      readFileSync(`data/sample/curriculum/${name}`, "utf8"),
    );
    return {
      ...file,
      courses: file.courses.map((course: { code: string }) => ({
        ...course,
        unit: unitOf(course.code),
      })),
    };
  }),
};

function spawn(): Worker {
  const worker = {
    onmessage: null as ((event: { data: unknown }) => void) | null,
    terminate: () => undefined,
    postMessage: (request: PlanRequest) =>
      queueMicrotask(() =>
        worker.onmessage?.({ data: plan(request, travelMinutes) }),
      ),
  };
  return worker as unknown as Worker;
}

/** What the server answers to /data/curricula.json: the file, or not found. */
function serve(answer: "file" | "missing" | "down") {
  const fetch = vi.fn(async () => {
    if (answer === "down") throw new TypeError("offline");
    return {
      ok: answer === "file",
      status: answer === "file" ? 200 : 404,
      json: async () => curricula,
    };
  });
  vi.stubGlobal("fetch", fetch);
  return fetch;
}

async function open(hash = "/", record?: object) {
  window.localStorage.clear();
  if (record) {
    window.localStorage.setItem("gradear.transcript", JSON.stringify(record));
  }
  window.history.replaceState(null, "", hash);
  render(
    <WorkspaceProvider term={term} spawn={spawn}>
      <DegreePanel />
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

const pick = (name: string, value: string) =>
  fireEvent.change(screen.getByLabelText(name), { target: { value } });

describe("DegreePanel", () => {
  it("loads the curricula only when it opens, in their own file", async () => {
    const fetch = serve("file");
    await open();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch).toHaveBeenCalledWith("/data/curricula.json");
  });

  it("says the curricula are not loaded yet when the file is not there, or offline without a copy", async () => {
    for (const answer of ["missing", "down"] as const) {
      serve(answer);
      await open();
      expect((await screen.findByRole("status")).textContent).toMatch(
        /matrizes ainda não foram carregadas/,
      );
      expect(screen.queryByLabelText("Curso")).toBeNull();
      cleanup();
    }
  });

  it("lists the degrees, and the versions of the one chosen with the one in force first", async () => {
    await open();
    const degrees = within(screen.getByLabelText("Curso"))
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(degrees).toEqual([
      "Escolha o curso",
      "Engenharia de Software",
      "Engenharia de Testes",
    ]);
    pick("Curso", "Engenharia de Software");
    const versions = within(screen.getByLabelText("Matriz"))
      .getAllByRole("option")
      .map((option) => option.textContent);
    expect(versions).toEqual(["6360/2 (atual)", "6360/1"]);
    expect(window.location.hash).toBe("#m=6360-2");
  });

  it("does not ask for the version when the degree has only one", async () => {
    await open();
    pick("Curso", "Engenharia de Testes");
    expect(screen.queryByLabelText("Matriz")).toBeNull();
    expect(window.location.hash).toMatch(/^#m=/);
  });

  it("finds the curriculum by itself from the transcript and keeps it out of the address", async () => {
    await open("/", {
      passed: ["MAT0025"],
      pending: [],
      names: {},
      curriculum: "6360/1",
    });
    expect(
      (await screen.findByLabelText<HTMLSelectElement>("Matriz")).value,
    ).toBe("6360/1");
    expect(screen.getByText(/Achada no seu histórico: 6360\/1/)).toBeTruthy();
    expect(window.location.hash).not.toContain("m=");
  });

  it("does not trust a curriculum code that someone wrote into the browser by hand", async () => {
    await open("/", {
      passed: [],
      pending: [],
      names: {},
      curriculum: "<img src=x>",
    });
    await screen.findByLabelText("Curso");
    expect(screen.queryByText(/Achada no seu histórico/)).toBeNull();
  });

  it("lets the student change the one from the transcript, and go back to it", async () => {
    await open("/", {
      passed: ["MAT0025"],
      pending: [],
      names: {},
      curriculum: "6360/1",
    });
    await screen.findByLabelText("Matriz");
    pick("Matriz", "6360/2");
    expect(window.location.hash).toBe("#m=6360-2");
    fireEvent.click(
      screen.getByRole("button", { name: "Usar a do histórico" }),
    );
    expect(window.location.hash).not.toContain("m=");
  });

  it("marks a whole level by hand and shows what is left, level by level", async () => {
    await open("/#m=6360-2");
    const left = await screen.findByRole("region", {
      name: "Obrigatórias que faltam",
    });
    expect(within(left).getByText("1º nível")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Marcar o 1º nível inteiro" }),
    );
    expect(within(left).queryByText("1º nível")).toBeNull();
    expect(within(left).getByText("2º nível")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Desmarcar o 1º nível" }),
    ).toBeTruthy();
    const kept = JSON.parse(
      window.localStorage.getItem("gradear.transcript") ?? "{}",
    );
    expect(kept.passed).toEqual(["MAT0025", "FGA0108", "FGA0157"]);
  });

  const kept = () =>
    JSON.parse(window.localStorage.getItem("gradear.transcript") ?? "{}");
  const statistics = "Probabilidade e Estatística Aplicado a Engenharia";
  const leftRegion = () =>
    screen.findByRole("region", { name: "Obrigatórias que faltam" });

  it("counts a mark by hand as taken, and unmarking takes it off both lists", async () => {
    await open("/#m=6360-2");
    await leftRegion();
    fireEvent.click(
      screen.getByRole("button", { name: "Marcar o 1º nível inteiro" }),
    );
    expect(kept().direct).toEqual(kept().passed);
    fireEvent.click(
      screen.getByRole("button", { name: "Desmarcar o 1º nível" }),
    );
    expect(kept().passed).toEqual([]);
    expect(kept().direct).toEqual([]);
  });

  it("does not call taken what an equivalent already fulfils, when marking the level", async () => {
    await open("/#m=6360-2", {
      passed: ["EST0023"],
      direct: ["EST0023"],
      pending: [],
      names: {},
    });
    await leftRegion();
    fireEvent.click(
      screen.getByRole("button", { name: "Marcar o 1º nível inteiro" }),
    );
    expect(kept().direct).toContain("MAT0025");
    expect(kept().direct).not.toContain("FGA0157");
    expect(kept().passed).not.toContain("FGA0157");
  });

  it("does not take a second step from a course only counted as fulfilled", async () => {
    await open("/#m=6360-2", {
      passed: ["EST0023"],
      direct: [],
      pending: [],
      names: {},
    });
    expect(within(await leftRegion()).getByText(statistics)).toBeTruthy();
  });

  it("keeps what an old record says was passed, without guessing how", async () => {
    await open("/#m=6360-2", { passed: ["MAT0025"], pending: [], names: {} });
    expect(within(await leftRegion()).queryByText("Cálculo 1")).toBeNull();
    expect(kept()).toEqual({ passed: ["MAT0025"], pending: [], names: {} });
  });

  it("counts an equivalent of the curriculum as done", async () => {
    await open("/#m=6360-2", {
      passed: ["EST0023"],
      direct: ["EST0023"],
      pending: [],
      names: {},
    });
    const left = await screen.findByRole("region", {
      name: "Obrigatórias que faltam",
    });
    expect(
      within(left).queryByText(
        "Probabilidade e Estatística Aplicado a Engenharia",
      ),
    ).toBeNull();
    expect(within(left).getByText("Cálculo 1")).toBeTruthy();
  });

  it("says which have a section this term, which have none, and adds nothing until touched", async () => {
    await open("/#m=6360-2");
    const left = await screen.findByRole("region", {
      name: "Obrigatórias que faltam",
    });
    // The FCTE is loaded and has no section of the TCC: that one is really without a section.
    expect(within(left).getAllByText("Sem turma em 2027.1")).toHaveLength(1);
    expect(window.location.hash).not.toContain("d=");
    const choose = within(left).getByRole("button", {
      name: "Escolher Matemática Discreta 2",
    });
    expect(choose.getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(choose);
    expect(window.location.hash).toContain("d=FGA0108~");
    expect(
      within(left)
        .getByRole("button", { name: "Escolher Matemática Discreta 2" })
        .getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(
      within(left).getByRole("button", {
        name: "Escolher Matemática Discreta 2",
      }),
    );
    expect(window.location.hash).not.toContain("FGA0108");
  });

  it("does not call no section the courses of a unit that is not loaded, and warns once", async () => {
    await open("/#m=6360-2");
    const left = await screen.findByRole("region", {
      name: "Obrigatórias que faltam",
    });
    // Cálculo 1 is of the Institute of Mathematics, which the offering does not have yet.
    expect(
      within(left).getAllByText("Turmas ainda não carregadas"),
    ).toHaveLength(1);
    const warnings = within(left).getAllByText(/ainda não foram carregadas/);
    expect(warnings).toHaveLength(1);
    expect(warnings[0].textContent).toMatch(
      /Faltam as turmas de Matemática: elas ainda não foram carregadas\. Confira no SIGAA\./,
    );
  });

  it("offers no button for what has no section", async () => {
    await open("/#m=6360-2");
    const left = await screen.findByRole("region", {
      name: "Obrigatórias que faltam",
    });
    expect(
      within(left).queryByRole("button", {
        name: "Escolher Trabalho de Conclusão de Curso 1",
      }),
    ).toBeNull();
  });

  it("tells the hours that are left, of the mandatory and of the optional courses", async () => {
    await open("/#m=6360-2", {
      passed: ["CIC0135"],
      pending: [],
      names: {},
    });
    const hours = await screen.findByText(/obrigatórias/, {
      selector: "p",
    });
    expect(hours.textContent).toMatch(/570 h de obrigatórias/);
    expect(hours.textContent).toMatch(/60 h de optativas/);
  });

  it("keeps the optional courses apart and closed", async () => {
    await open("/#m=6360-2");
    const details = (await screen.findByText(/^Optativas do curso/)).closest(
      "details",
    );
    expect(details?.open).toBe(false);
    expect(
      within(details as HTMLElement).getByText("Teoria dos Grafos"),
    ).toBeTruthy();
  });

  it("goes on to the guided path with what was chosen", async () => {
    await open("/#m=6360-2&d=FGA0108~,FGA0146~");
    fireEvent.click(
      await screen.findByRole("button", {
        name: /Seguir para o caminho guiado/,
      }),
    );
    expect(window.location.hash).toContain("s=caminho");
  });

  it("explains near the disabled guide button when courses are available to choose, and hides the hint once one is chosen", async () => {
    await open("/#m=6360-2");
    const guide = (await screen.findByRole("button", {
      name: /Seguir para o caminho guiado/,
    })) as HTMLButtonElement;
    expect(guide.disabled).toBe(true);
    const hint = screen.getByText(/Toque em "Escolher".*disciplina/i);
    expect(hint).toBeTruthy();
    expect(guide.getAttribute("aria-describedby")).toBe(hint.id);

    fireEvent.click(
      screen.getByRole("button", { name: "Escolher Matemática Discreta 2" }),
    );
    expect(guide.disabled).toBe(false);
    expect(guide.getAttribute("aria-describedby")).toBeNull();
    expect(screen.queryByText(/Toque em "Escolher".*disciplina/i)).toBeNull();
  });

  it("explains near the disabled guide button when no course in the curriculum has open sections", async () => {
    const unloaded = {
      sample: true,
      curricula: [
        {
          degree: "LETRAS",
          code: "4120/1",
          confidence: "unconfirmed",
          courses: [
            {
              code: "LET0001",
              name: "INTRODUÇÃO AOS ESTUDOS LITERÁRIOS",
              hours: 60,
              suggestedTerm: 1,
              mandatory: true,
              unit: "INSTITUTO DE LETRAS",
              prerequisites: [],
              equivalents: [],
            },
            {
              code: "LET0002",
              name: "OFICINA DE LEITURA",
              hours: 60,
              suggestedTerm: null,
              mandatory: false,
              unit: "INSTITUTO DE LETRAS",
              prerequisites: [],
              equivalents: [],
            },
          ],
        },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => unloaded,
      })),
    );
    await open("/#m=4120-1");
    const guide = (await screen.findByRole("button", {
      name: /Seguir para o caminho guiado/,
    })) as HTMLButtonElement;
    expect(screen.getByText(/Currículo não confirmado/)).toBeTruthy();
    expect(guide.disabled).toBe(true);
    const hint = screen.getByText(
      /turmas deste curso ainda não foram carregadas.*SIGAA.*Disciplinas/i,
    );
    expect(hint).toBeTruthy();
    expect(guide.getAttribute("aria-describedby")).toBe(hint.id);
  });

  it("explains near the disabled guide button when remaining courses only have sections on another campus", async () => {
    const otherCampusOnly = {
      sample: true,
      curricula: [
        {
          degree: "ENGENHARIA DE SOFTWARE",
          code: "4120/2",
          confidence: "official",
          courses: [
            {
              code: "FGA0146",
              name: "ESTRUTURAS DE DADOS 1",
              hours: 60,
              suggestedTerm: 1,
              mandatory: true,
              unit: FCTE,
              prerequisites: [],
              equivalents: [],
            },
          ],
        },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => otherCampusOnly,
      })),
    );
    await open("/#m=4120-2&c=darcy-ribeiro");
    const guide = (await screen.findByRole("button", {
      name: /Seguir para o caminho guiado/,
    })) as HTMLButtonElement;
    expect(screen.queryByText(/Currículo não confirmado/)).toBeNull();
    expect(guide.disabled).toBe(true);
    const hint = screen.getByText(
      /outro campus.*Aceite outro campus.*Disciplinas/i,
    );
    expect(hint).toBeTruthy();
    expect(guide.getAttribute("aria-describedby")).toBe(hint.id);
    expect(
      screen.queryByText(/turmas deste curso ainda não foram carregadas/i),
    ).toBeNull();
  });

  it("shows a neutral hint when no remaining course is open, other-campus or not-loaded", async () => {
    const noneOffered = {
      sample: true,
      curricula: [
        {
          degree: "ENGENHARIA DE SOFTWARE",
          code: "4120/3",
          confidence: "official",
          courses: [
            {
              code: "FGA9999",
              name: "TRABALHO DE CONCLUSÃO DE CURSO 1",
              hours: 60,
              suggestedTerm: 1,
              mandatory: true,
              unit: FCTE,
              prerequisites: [],
              equivalents: [],
            },
          ],
        },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => noneOffered,
      })),
    );
    await open("/#m=4120-3");
    const guide = (await screen.findByRole("button", {
      name: /Seguir para o caminho guiado/,
    })) as HTMLButtonElement;
    expect(guide.disabled).toBe(true);
    const hint = screen.getByText(
      /Não há turmas disponíveis desta matriz para escolher agora.*Disciplinas/i,
    );
    expect(hint).toBeTruthy();
    expect(guide.getAttribute("aria-describedby")).toBe(hint.id);
    expect(
      screen.queryByText(/turmas deste curso ainda não foram carregadas/i),
    ).toBeNull();
  });
});

describe("DegreePanel marking by hand", () => {
  it("keeps the list open and the focus where it was after the first mark", async () => {
    await open("/#m=6360-2");
    const box = await screen.findByRole("checkbox", { name: /Cálculo 1/ });
    const details = box.closest("details") as HTMLDetailsElement;
    expect(details.open).toBe(true);
    box.focus();
    fireEvent.click(box);
    expect(details.open).toBe(true);
    expect(document.activeElement).toBe(
      screen.getByRole("checkbox", { name: /Cálculo 1/ }),
    );
  });

  it("says who fulfils a course by equivalence and lets the student undo that one", async () => {
    await open("/#m=6360-2", {
      passed: ["EST0023"],
      direct: ["EST0023"],
      pending: [],
      names: { EST0023: "Estatística Aplicada" },
    });
    fireEvent.click(await screen.findByText("Marcar o que já cursei"));
    const box = screen.getByRole("checkbox", {
      name: /Probabilidade e Estatística/,
    }) as HTMLInputElement;
    expect(box.checked).toBe(true);
    expect(
      screen.getByText(/cumprida por Estatística Aplicada \(EST0023\)/),
    ).toBeTruthy();
    fireEvent.click(box);
    expect(
      JSON.parse(window.localStorage.getItem("gradear.transcript") ?? "{}")
        .passed,
    ).toEqual([]);
  });

  it("undoes with one touch a course the transcript itself says was fulfilled", async () => {
    await open("/#m=6360-2", {
      passed: ["EST0023", "FGA0157"],
      direct: ["EST0023"],
      pending: [],
      names: {},
    });
    fireEvent.click(await screen.findByText("Marcar o que já cursei"));
    const box = () =>
      screen.getByRole<HTMLInputElement>("checkbox", {
        name: /Probabilidade e Estatística/,
      });
    expect(box().checked).toBe(true);
    fireEvent.click(box());
    expect(box().checked).toBe(false);
    const record = window.localStorage.getItem("gradear.transcript") ?? "{}";
    expect(JSON.parse(record).passed).toEqual([]);
  });

  it("warns that a curriculum was refused instead of showing it empty", async () => {
    const broken = {
      ...curricula,
      curricula: [
        ...curricula.curricula,
        { ...curricula.curricula[0], code: "7777/1", courses: "x" },
      ],
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({ ok: true, status: 200, json: async () => broken })),
    );
    await open();
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /7777\/1.*não pôde ser lida/,
    );
  });
});

describe("the whole screen and the curricula file", () => {
  it("downloads the file only when the student opens Meu curso", async () => {
    const calls: string[] = [];
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        calls.push(url);
        const body = url.includes("curricula")
          ? curricula
          : {
              sample: true,
              offering: withUnits,
              reviews: [sampleOf("reviews-undb")],
            };
        return { ok: true, status: 200, json: async () => body };
      }),
    );
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
    render(<Planner spawn={spawn} />);
    await screen.findByRole("button", { name: /Escolher meu curso/ });
    await act(async () => undefined);
    expect(calls).toEqual(["/data/term.json"]);
    fireEvent.click(screen.getByRole("button", { name: /Escolher meu curso/ }));
    await screen.findByLabelText("Curso", { selector: "select" });
    expect(calls).toEqual(["/data/term.json", "/data/curricula.json"]);
  });
});

describe("Start and the degree", () => {
  it("offers the choice of the degree", async () => {
    window.localStorage.clear();
    window.history.replaceState(null, "", "/");
    render(
      <WorkspaceProvider term={term} spawn={spawn}>
        <Start />
      </WorkspaceProvider>,
    );
    await act(async () => undefined);
    fireEvent.click(screen.getByRole("button", { name: /Escolher meu curso/ }));
    expect(window.location.hash).toContain("s=curso");
  });
});
