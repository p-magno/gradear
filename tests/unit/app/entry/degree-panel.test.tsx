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
import { DegreePanel } from "../../../../src/app/entry/degree-panel";
import { Start } from "../../../../src/app/entry/start";
import { Planner } from "../../../../src/app/planner/planner";
import { WorkspaceProvider } from "../../../../src/app/planner/workspace";
import {
  curricula,
  sampleOf,
  serve,
  spawn,
  term,
  withDegree,
  withUnits,
} from "./world";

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
    const curriculaCalls = fetch.mock.calls.filter(
      (call) => (call as unknown[])[0] === "/data/curricula.json",
    );
    expect(curriculaCalls).toHaveLength(1);
  });

  it("says the curricula are not loaded yet when the file is not there, or offline without a copy", async () => {
    for (const answer of ["missing", "down"] as const) {
      serve(answer);
      await open();
      expect(
        await screen.findByText(/matrizes ainda não foram carregadas/),
      ).toBeTruthy();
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
    expect(window.location.hash).toBe("#c=gama&m=6360-2");
  });

  describe("the shift beside the code (ADR 0065)", () => {
    const administration = withDegree("ADMINISTRAÇÃO", [
      ["8117/1", "2020.1"],
      ["8150/1", "2018.2"],
    ]);
    const versions = () =>
      within(screen.getByLabelText("Matriz"))
        .getAllByRole("option")
        .map((option) => option.textContent);
    const chosen = () =>
      screen.getByLabelText<HTMLSelectElement>("Matriz").value;
    const fromTranscript = (curriculum: string) => ({
      passed: ["MAT0025"],
      pending: [],
      names: {},
      curriculum,
    });

    it("tells the day from the night and marks the newest version of each", async () => {
      serve("file", administration);
      await open();
      pick("Curso", "Administração");
      expect(versions()).toEqual([
        "8117/1 diurno (atual)",
        "8150/1 noturno (atual)",
      ]);
    });

    it("keeps picking the same version by the name of the degree", async () => {
      serve("file", administration);
      await open();
      pick("Curso", "Administração");
      expect(chosen()).toBe("8117/1");
      pick("Matriz", "8150/1");
      expect(chosen()).toBe("8150/1");
      expect(window.location.hash).toContain("m=8150-1");
    });

    it("changes nothing in a degree with two codes and no confirmed shift", async () => {
      serve(
        "file",
        withDegree("CURSO SEM TURNO", [
          ["9100/1", "2017.2"],
          ["9200/1", "2016.1"],
        ]),
      );
      await open();
      pick("Curso", "Curso Sem Turno");
      expect(versions()).toEqual(["9100/1 (atual)", "9200/1"]);
    });

    it("writes the shift only beside the code that a document confirms", async () => {
      serve(
        "file",
        withDegree("FÍSICA", [
          ["1112/2", "2027.1"],
          ["1147/1", "2018.2"],
          ["931/1", "2017.2"],
        ]),
      );
      await open();
      pick("Curso", "Física");
      expect(versions()).toEqual([
        "1112/2 (atual)",
        "1147/1 noturno (atual)",
        "931/1",
      ]);
    });

    it("keeps the version that was in the address", async () => {
      serve("file", administration);
      await open("/#m=8150-1");
      await screen.findByLabelText("Matriz");
      expect(chosen()).toBe("8150/1");
      expect(window.location.hash).toContain("m=8150-1");
    });

    it("keeps the version of the transcript, day or night, out of the address", async () => {
      for (const code of ["8117/1", "8150/1"]) {
        serve("file", administration);
        await open("/", fromTranscript(code));
        await screen.findByLabelText("Matriz");
        expect(chosen()).toBe(code);
        expect(
          screen.getByText(new RegExp(`Achada no seu histórico: ${code}`)),
        ).toBeTruthy();
        expect(window.location.hash).not.toContain("m=");
        cleanup();
      }
    });

    it("goes back to the version of the transcript when the degree is picked again by name", async () => {
      serve("file", administration);
      await open("/", fromTranscript("8150/1"));
      await screen.findByLabelText("Matriz");
      pick("Curso", "Engenharia de Software");
      pick("Curso", "Administração");
      expect(chosen()).toBe("8150/1");
      expect(window.location.hash).not.toContain("m=");
    });
  });

  describe("in a degree without the number of SIGAA (ADR 0066)", () => {
    const NAME = "Direito Inventado";
    const versions = () =>
      [...screen.getByLabelText<HTMLSelectElement>("Matriz").options].map(
        ({ textContent }) => textContent,
      );
    const chosen = () =>
      screen.getByLabelText<HTMLSelectElement>("Matriz").selectedOptions[0]
        .textContent;
    /** Everything a student, a screen reader or a copied link can get from the page. */
    const nothingRaw = () => {
      const everything = `${document.body.innerHTML} ${window.location.href}`;
      expect(everything).not.toMatch(/nf-|\/-\d/);
    };
    beforeEach(() =>
      serve(
        "file",
        withDegree("DIREITO INVENTADO", [
          ["nf-direito-inventado-bacharelado-2017.2", "2017.2"],
          ["nf-direito-inventado-bacharelado-2019.2", "2019.2"],
        ]),
      ),
    );

    it("lists the degree, opens the newest version and says it is not confirmed", async () => {
      await open();
      await screen.findByLabelText("Curso");
      pick("Curso", NAME);
      expect(versions()).toEqual(["2019.2 bacharelado", "2017.2 bacharelado"]);
      expect(chosen()).toBe("2019.2 bacharelado");
      expect(screen.getByText(/Currículo não confirmado/)).toBeTruthy();
      expect(
        screen.getByRole("region", { name: "O que você já cursou" }),
      ).toBeTruthy();
      expect(window.location.hash).toContain(
        "m=direito-inventado-bacharelado-2019.2",
      );
      nothingRaw();
    });

    it("keeps the version picked by hand when the address is opened again", async () => {
      await open();
      await screen.findByLabelText("Curso");
      pick("Curso", NAME);
      pick("Matriz", "direito-inventado-bacharelado-2017.2");
      const { hash } = window.location;
      cleanup();
      await open(`/${hash}`);
      expect(await screen.findByLabelText("Matriz")).toBeTruthy();
      expect(chosen()).toBe("2017.2 bacharelado");
      nothingRaw();
    });

    it("keeps the version saved in the browser, with a number or without", async () => {
      for (const saved of [
        "#m=direito-inventado-bacharelado-2017.2",
        "#m=6360-1",
      ]) {
        window.localStorage.clear();
        window.localStorage.setItem("gradear.choices", saved);
        window.history.replaceState(null, "", "/");
        render(
          <WorkspaceProvider term={term} spawn={spawn}>
            <DegreePanel />
          </WorkspaceProvider>,
        );
        await screen.findByLabelText("Matriz");
        expect(chosen()).toBe(
          saved === "#m=6360-1" ? "6360/1" : "2017.2 bacharelado",
        );
        cleanup();
      }
    });

    it("opens with no degree chosen when the version left the data", async () => {
      await open("/#m=direito-inventado-bacharelado-2010.1");
      expect((await screen.findByLabelText("Curso")).textContent).toContain(
        NAME,
      );
      expect(screen.getByLabelText<HTMLSelectElement>("Curso").value).toBe("");
      expect(screen.queryByLabelText("Matriz")).toBeNull();
      expect(screen.queryByRole("alert")).toBeNull();
    });

    it("leaves the curriculum of the transcript alone", async () => {
      await open("/", {
        passed: ["MAT0025"],
        pending: [],
        names: {},
        curriculum: "6360/2",
      });
      expect(
        await screen.findByText(/Achada no seu histórico: 6360\/2/),
      ).toBeTruthy();
      pick("Curso", NAME);
      expect(chosen()).toBe("2019.2 bacharelado");
      fireEvent.click(
        screen.getByRole("button", { name: "Usar a do histórico" }),
      );
      expect(chosen()).toBe("6360/2 (atual)");
    });

    it("keeps the current one of a degree that has numbers, and lists the copies after", async () => {
      serve(
        "file",
        withDegree("DIREITO INVENTADO", [
          ["nf-direito-inventado-bacharelado-2026.1", "2026.1"],
          ["7777/1", "2015.1"],
          ["7777/-1", "2010.1"],
        ]),
      );
      await open();
      await screen.findByLabelText("Curso");
      pick("Curso", NAME);
      expect(versions()).toEqual(["7777/1 (atual)", "2026.1 bacharelado"]);
      expect(chosen()).toBe("7777/1 (atual)");
      nothingRaw();
    });

    it("tells the old versions of História by the shift, with no version called current", async () => {
      serve(
        "file",
        withDegree("HISTÓRIA INVENTADA", [
          ["nf-historia-inventada-licenciatura-2020.1", "2020.1"],
          ["3417/-2", "2019.2"],
          ["3476/-2", "2017.1"],
        ]),
      );
      await open();
      await screen.findByLabelText("Curso");
      pick("Curso", "História Inventada");
      expect([...versions()].sort()).toEqual([
        "2017.1 noturno",
        "2019.2 diurno",
        "2020.1 licenciatura",
      ]);
      nothingRaw();
    });

    it("names a refused one by the degree and the term", async () => {
      const file = withDegree("DIREITO INVENTADO", [
        ["nf-direito-inventado-bacharelado-2019.2", "2019.2"],
      ]);
      serve("file", {
        ...file,
        curricula: file.curricula.map((c) =>
          c.degree === "DIREITO INVENTADO" ? { ...c, courses: [] } : c,
        ),
      });
      await open();
      expect((await screen.findByRole("alert")).textContent).toMatch(
        /^A matriz Direito Inventado 2019\.2 não pôde ser lida/,
      );
      nothingRaw();
    });
  });

  it("does not ask for the version when the degree has only one", async () => {
    await open();
    pick("Curso", "Engenharia de Testes");
    expect(screen.queryByLabelText("Matriz")).toBeNull();
    expect(window.location.hash).toMatch(/^#c=darcy-ribeiro&m=9001-1$/);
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
    expect(window.location.hash).toBe("#c=gama&m=6360-2");
    fireEvent.click(
      screen.getByRole("button", { name: "Usar a do histórico" }),
    );
    expect(window.location.hash).not.toContain("m=");
  });

  const kept = () =>
    JSON.parse(window.localStorage.getItem("gradear.transcript") ?? "{}");
  const statistics = /Probabilidade e Estatística Aplicado a Engenharia/;
  const takenList = () =>
    screen.findByRole("region", { name: "O que você já cursou" });
  const box = (name: RegExp) =>
    screen.getByRole<HTMLInputElement>("checkbox", { name });
  const markFirst = () =>
    fireEvent.click(
      screen.getByRole("button", { name: "Marcar o 1º semestre inteiro" }),
    );
  const unmarkFirst = () =>
    fireEvent.click(
      screen.getByRole("button", { name: "Desmarcar o 1º semestre" }),
    );

  it("marks a whole semester by hand and counts it, semester by semester", async () => {
    await open("/#m=6360-2");
    const list = await takenList();
    expect(within(list).getByText("1º semestre")).toBeTruthy();
    expect(within(list).getByText("2º semestre")).toBeTruthy();
    const count = () => within(list).getByRole("heading").textContent;
    expect(count()).toMatch(/^Já cursou · 0 de \d+ obrigatórias$/);
    markFirst();
    expect(count()).toMatch(/^Já cursou · 3 de \d+ obrigatórias$/);
    expect(box(/Cálculo 1/).checked).toBe(true);
    expect(kept().passed).toEqual(["MAT0025", "FGA0108", "FGA0157"]);
  });

  it("shows only what was passed, and offers nothing to take", async () => {
    await open("/#m=6360-2");
    await takenList();
    expect(
      screen.queryByRole("button", { name: /Quero pegar [^→]|Escolher / }),
    ).toBeNull();
    expect(screen.queryByText(/Sem turma|com turma/)).toBeNull();
    expect(window.location.hash).not.toContain("d=");
  });

  it("counts a mark by hand as taken, and unmarking takes it off both lists", async () => {
    await open("/#m=6360-2");
    await takenList();
    markFirst();
    expect(kept().direct).toEqual(kept().passed);
    unmarkFirst();
    expect(kept().passed).toEqual([]);
    expect(kept().direct).toEqual([]);
  });

  it("does not call taken what an equivalent already fulfils, when marking the semester", async () => {
    await open("/#m=6360-2", {
      passed: ["EST0023"],
      direct: ["EST0023"],
      pending: [],
      names: {},
    });
    await takenList();
    markFirst();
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
    await takenList();
    expect(box(statistics).checked).toBe(false);
  });

  it("keeps what an old record says was passed, without guessing how", async () => {
    await open("/#m=6360-2", { passed: ["MAT0025"], pending: [], names: {} });
    await takenList();
    expect(box(/Cálculo 1/).checked).toBe(true);
    expect(kept()).toEqual({ passed: ["MAT0025"], pending: [], names: {} });
  });

  it("counts an equivalent of the curriculum as done", async () => {
    await open("/#m=6360-2", {
      passed: ["EST0023"],
      direct: ["EST0023"],
      pending: [],
      names: {},
    });
    await takenList();
    expect(box(statistics).checked).toBe(true);
    expect(box(/Cálculo 1/).checked).toBe(false);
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
    const details = (
      await screen.findByText("Optativas que já cursei")
    ).closest("details");
    expect(details?.open).toBe(false);
    expect(
      within(details as HTMLElement).getByRole("checkbox", {
        name: /Teoria dos Grafos/,
      }),
    ).toBeTruthy();
  });

  it("goes on to choose what to take, keeping what was on the list", async () => {
    await open("/#m=6360-2&d=FGA0108~,FGA0146~");
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Continuar: o que quero pegar →",
      }),
    );
    expect(window.location.hash).toContain("s=disciplinas");
    expect(window.location.hash).toContain("d=FGA0108~,FGA0146~");
  });

  it("says a curriculum is not confirmed", async () => {
    const unconfirmed = {
      ...curricula,
      curricula: curricula.curricula.map((c) => ({
        ...c,
        confidence: "unconfirmed",
      })),
    };
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        json: async () => unconfirmed,
      })),
    );
    await open("/#m=6360-2");
    expect(await screen.findByText(/Currículo não confirmado/)).toBeTruthy();
  });
});

describe("DegreePanel marking by hand", () => {
  it("keeps the list open and the focus where it was after the first mark", async () => {
    await open("/#m=6360-2");
    const box = await screen.findByRole("checkbox", { name: /Cálculo 1/ });
    expect(box.closest("details")).toBeNull();
    box.focus();
    fireEvent.click(box);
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
    const box = await screen.findByRole("checkbox", {
      name: /Probabilidade e Estatística/,
    });
    expect(box).toHaveProperty("checked", true);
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
    await screen.findByRole("region", { name: "O que você já cursou" });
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
    await screen.findByRole("button", { name: "Marcar à mão" });
    await act(async () => undefined);
    expect(calls).toEqual(["/data/term.json", "/data/changes.json"]);
    fireEvent.click(screen.getByRole("button", { name: "Marcar à mão" }));
    await screen.findByLabelText("Curso", { selector: "select" });
    expect(calls).toEqual([
      "/data/term.json",
      "/data/changes.json",
      "/data/curricula.json",
    ]);
  });
});

describe("the curricula, read once", () => {
  const twice = () => (
    <WorkspaceProvider term={term} spawn={spawn}>
      <DegreePanel />
      <DegreePanel />
    </WorkspaceProvider>
  );
  it("is asked once, however many screens show it", async () => {
    const fetch = serve("file");
    render(twice());
    await act(async () => undefined);
    const curriculaCalls = fetch.mock.calls.filter(
      (call) => (call as unknown[])[0] === "/data/curricula.json",
    );
    expect(curriculaCalls).toHaveLength(1);
  });

  it("is asked again by the next screen after a failure", async () => {
    const Screens = ({ shown }: { shown: boolean }) => (
      <WorkspaceProvider term={term} spawn={spawn}>
        {shown && <DegreePanel />}
      </WorkspaceProvider>
    );
    serve("down");
    const view = render(<Screens shown />);
    // The status says "Carregando" first: what matters is what it says in the end.
    expect(await screen.findByText(/não foram carregadas/)).toBeTruthy();
    serve("file");
    view.rerender(<Screens shown={false} />);
    view.rerender(<Screens shown />);
    expect(await screen.findByLabelText("Curso")).toBeTruthy();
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
    fireEvent.click(screen.getByRole("button", { name: "Marcar à mão" }));
    expect(window.location.hash).toContain("s=curso");
  });
});
