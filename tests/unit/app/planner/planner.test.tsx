// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { renderPlanner as render } from "../../../fixtures/render-planner";
import { readFileSync } from "node:fs";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { withFreshSeats } from "../../../../scripts/merge-offerings.mjs";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import Home from "../../../../src/app/page";
import { Planner } from "../../../../src/app/planner/planner";
import { type PlanRequest, plan } from "../../../../src/planner/plan";

vi.mock("../../../../src/curriculum/published-limit", () => ({
  publishedLimit: () => 32,
}));
const sampleOf = (name: string) =>
  JSON.parse(readFileSync(`data/sample/${name}.json`, "utf8"));
/** As the build publishes it: the seats of December are not shown (ADR 0038). */
const offering = withFreshSeats(sampleOf("offering"));
const reviews = [sampleOf("reviews-undb")];

/** Answers like the real worker, on the same thread. */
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
function serve(body: unknown, ok = true) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({ ok, status: 500, json: async () => body }),
  );
}
async function choose(query: string, code = query) {
  await opened();
  navigate("Disciplinas");
  fireEvent.change(await screen.findByRole("searchbox"), {
    target: { value: query },
  });
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${code}`) }));
}

/**
 * The page is open and has subscribed to the address. React does that in an effect that runs a
 * moment after the first paint: a test that clicks before it sees the page unchanged.
 */
async function opened() {
  await screen.findByRole("navigation", { name: "Principal" });
  await act(async () => undefined);
}

function navigate(name: string) {
  const nav = within(screen.getByRole("navigation", { name: "Principal" }));
  fireEvent.click(nav.getByRole("button", { name }));
}

/** jsdom does not open dialogs by itself. */
beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});

/** The score sits behind the button of the header: opens it and returns what is inside. */
function openScore() {
  fireEvent.click(screen.getByRole("button", { name: /De onde vem a nota/ }));
  return within(screen.getByRole("dialog", { name: "Nota da grade" }));
}
function closeScore() {
  fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
}

beforeEach(() => serve({ sample: true, offering, reviews }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("Planner", () => {
  it("names the product and says the data are invented", async () => {
    render(<Home />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      "Gradear",
    );
    expect(await screen.findByText("dados de exemplo")).toBeTruthy();
    expect(screen.getByText("2027.1")).toBeTruthy();
  });
  it("does not call real data an example", async () => {
    serve({ sample: false, offering, reviews });
    render(<Planner spawn={spawn} />);
    await screen.findByText("2027.1");
    expect(screen.queryByText("dados de exemplo")).toBeNull();
  });
  it("explains when the data cannot be loaded", async () => {
    serve(null, false);
    render(<Planner spawn={spawn} />);
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /Não foi possível carregar/,
    );
  });

  it("opens a shared week and keeps the choices while navigating", async () => {
    window.history.replaceState(null, "", "/#d=FGA0157&s=semana");
    render(<Planner spawn={spawn} />);
    await screen.findByRole("region", { name: "Grade aberta" });
    const nav = within(screen.getByRole("navigation", { name: "Principal" }));
    expect(
      nav.getByRole("button", { name: "Semana" }).getAttribute("aria-current"),
    ).toBe("page");
    expect(screen.getByText(/^3 grades possíveis/)).toBeTruthy();
    navigate("Comparar");
    fireEvent.click(screen.getByRole("button", { name: "Escolher grades" }));
    expect(screen.getByRole("list", { name: "Melhores grades" })).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("complementary", { name: "Menu" })).getByRole(
        "button",
        { name: "Já cursei" },
      ),
    );
    expect(
      screen.getByRole("heading", { name: "Sua grade sem choque de horário." }),
    ).toBeTruthy();
    expect(window.location.hash).toBe("#d=FGA0157&c=gama&s=inicio");
  });

  it("takes a student from an empty week to the list, then to priorities", async () => {
    render(<Planner spawn={spawn} />);
    await opened();
    navigate("Semana");
    fireEvent.click(
      screen.getByRole("button", { name: "Escolher disciplinas" }),
    );
    await choose("FGA0157");
    fireEvent.click(
      await screen.findByRole("button", { name: /Achar minha grade/ }),
    );
    expect(window.location.hash).toBe("#d=FGA0157&c=gama&s=docentes");
    fireEvent.click(screen.getByRole("button", { name: /^Pular/ }));
    expect(window.location.hash).toBe("#d=FGA0157&c=gama&s=caminho");
    navigate("Grades");
    expect(screen.getByRole("main", { name: "Melhores grades" })).toBeTruthy();
    fireEvent.click(
      openScore().getByRole("button", { name: "Ajustar prioridades" }),
    );
    expect(screen.getByRole("main", { name: "Suas prioridades" })).toBeTruthy();
    expect(window.location.hash).toBe("#d=FGA0157&c=gama&s=prioridades");
  });

  it("opens the screens with the number keys and walks the schedules with the arrows", async () => {
    window.history.replaceState(null, "", "/#d=FGA0157&s=semana");
    render(<Planner spawn={spawn} />);
    await screen.findByRole("region", { name: "Grade aberta" });
    fireEvent.keyDown(document, { key: "2" });
    expect(window.location.hash).toContain("s=grades");
    fireEvent.keyDown(document, { key: "3" });
    expect(window.location.hash).toContain("s=semana");
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(await screen.findByText(/^Grade #02 ·/)).toBeTruthy();
    fireEvent.keyDown(document, { key: "ArrowUp" });
    expect(await screen.findByText(/^Grade #01 ·/)).toBeTruthy();
    fireEvent.keyDown(document, { key: "ArrowUp" });
    expect(screen.getByText(/^Grade #01 ·/)).toBeTruthy();
  });

  it("keeps the shortcuts quiet while typing or with a dialog open", async () => {
    window.history.replaceState(null, "", "/#d=FGA0157&s=semana");
    render(<Planner spawn={spawn} />);
    await screen.findByRole("region", { name: "Grade aberta" });
    fireEvent.keyDown(screen.getAllByRole("searchbox", { hidden: true })[0], {
      key: "2",
    });
    expect(window.location.hash).toContain("s=semana");
    fireEvent.keyDown(document, { key: "2", ctrlKey: true });
    expect(window.location.hash).toContain("s=semana");
    openScore();
    fireEvent.keyDown(document, { key: "2" });
    expect(window.location.hash).toContain("s=semana");
  });

  it("keeps the shortcuts quiet while the calendar talks", async () => {
    window.history.replaceState(null, "", "/#d=FGA0157&s=semana");
    render(<Planner spawn={spawn} />);
    await screen.findByRole("region", { name: "Grade aberta" });
    const talk = document.body.appendChild(document.createElement("div"));
    talk.className = "talk";
    for (const key of ["1", "2", "3", "4", "5"]) {
      fireEvent.keyDown(document, { key });
    }
    fireEvent.keyDown(document, { key: "ArrowDown" });
    expect(window.location.hash).toBe("#d=FGA0157&s=semana");
    expect(screen.getByText(/^Grade #01 ·/)).toBeTruthy();
    talk.remove();
    fireEvent.keyDown(document, { key: "2" });
    expect(window.location.hash).toContain("s=grades");
  });

  it("flips the theme and remembers it on this device", async () => {
    render(<Planner spawn={spawn} />);
    await opened();
    fireEvent.click(
      screen.getAllByRole("button", { name: "Usar tema escuro" })[0],
    );
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(localStorage.getItem("gradear-theme")).toBe("dark");
    expect(document.documentElement.dataset.scene).toBe("night");
    fireEvent.click(
      screen.getAllByRole("button", { name: "Usar tema claro" })[0],
    );
    expect(document.documentElement.dataset.theme).toBe("light");
    delete document.documentElement.dataset.theme;
  });

  it("opens and closes the menu of the phone", async () => {
    render(<Planner spawn={spawn} />);
    await opened();
    fireEvent.click(screen.getByRole("button", { name: "Abrir o menu" }));
    const menu = within(screen.getByRole("dialog", { name: "Menu" }));
    fireEvent.click(menu.getByRole("button", { name: "Já cursei" }));
    expect(window.location.hash).toContain("s=inicio");
    expect(screen.queryByRole("dialog", { name: "Menu" })).toBeNull();
  });

  it("keeps a single panel title in the page", async () => {
    render(<Planner spawn={spawn} />);
    await opened();
    expect(document.querySelectorAll("#panel-title")).toHaveLength(1);
  });

  it("opens a shared comparison even without in-memory picks", async () => {
    window.history.replaceState(null, "", "/#d=FGA0157&s=comparar");
    render(<Planner spawn={spawn} />);
    expect(
      await screen.findByRole("button", { name: "Escolher grades" }),
    ).toBeTruthy();
  });
  it("falls back to the first schedule for unknown panels and missing picks", async () => {
    window.history.replaceState(null, "", "/#d=FGA0157&s=unknown&a=FGA0157-99");
    render(<Planner spawn={spawn} />);
    expect(await screen.findByText(/^Grade #01 ·/)).toBeTruthy();
  });
  it("keeps the selected week on reload without planning again on navigation", async () => {
    const start = vi.fn(spawn);
    window.history.replaceState(null, "", "/#d=FGA0157&s=semana");
    render(<Planner spawn={start} />);
    await screen.findByRole("region", { name: "Grade aberta" });
    navigate("Grades");
    const list = screen.getByRole("list", { name: "Melhores grades" });
    fireEvent.click(within(list).getAllByRole("button")[1]);
    expect(window.location.hash).toMatch(/&s=semana&a=FGA0157-\d+$/);
    expect(start).toHaveBeenCalledTimes(1);
    cleanup();
    localStorage.clear();
    render(<Planner spawn={spawn} />);
    expect(await screen.findByText(/^Grade #02 ·/)).toBeTruthy();
  });
  it("shows the recovery suggestion alone when no schedule fits", async () => {
    window.history.replaceState(
      null,
      "",
      "/#d=FGA0146,MAT0026&f=FGA0146-02,MAT0026-02&s=grades",
    );
    render(<Planner spawn={spawn} />);
    await screen.findByText(/Se uma destas virar/);
    expect(
      screen.queryByRole("button", { name: "Escolher disciplinas" }),
    ).toBeNull();
  });
  it("finds a course without accents and ranks its schedules", async () => {
    render(<Planner spawn={spawn} />);
    await choose("calculo", "MAT0026");
    await choose("FGA0146");
    expect(await screen.findByText(/grades possíveis\.$/)).toBeTruthy();
    navigate("Grades");
    const cards = within(
      screen.getByRole("list", { name: "Melhores grades" }),
    ).getAllByRole("button");
    const scores = cards.map((card) => Number.parseInt(card.textContent ?? ""));
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(cards[0].getAttribute("aria-pressed")).toBe("true");
  });
  it("shows where the score of the chosen schedule comes from", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0108");
    navigate("Grades");
    const list = await screen.findByRole("list", { name: "Melhores grades" });
    expect(openScore().getByText("Sem aula no sábado")).toBeTruthy();
    closeScore();
    fireEvent.click(within(list).getAllByRole("button")[1]);
    expect(openScore().getByText("Tem aula no sábado")).toBeTruthy();
  });
  it("shows what each source says of the professor, and counts it in the score", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0157");
    navigate("Semana");
    expect(await screen.findByText("didática 4,7 de 5")).toBeTruthy();
    expect(screen.getByText(/^93% recomendam · 14 avaliações/)).toBeTruthy();
    expect(
      openScore().getByText(/^Nota média dos professores: 94%/),
    ).toBeTruthy();
  });
  it("is neutral about a professor without reviews, and says when they are few", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0313");
    navigate("Semana");
    expect(await screen.findByText(/4 avaliações, ainda poucas/)).toBeTruthy();
    navigate("Grades");
    const list = screen.getByRole("list", { name: "Melhores grades" });
    fireEvent.click(within(list).getAllByRole("button")[1]);
    expect(screen.getByText("Ninguém avaliou ainda.")).toBeTruthy();
  });
  it("offers more schedules when a course becomes optional", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0313");
    await choose("FGA0146");
    await screen.findByText(/^4 grades possíveis/);
    fireEvent.click(
      screen.getByRole("button", { name: /Estruturas.*obrigatória/ }),
    );
    expect(await screen.findByText(/^6 grades possíveis/)).toBeTruthy();
  });
  it("says what to do when nothing fits", async () => {
    const [ed1, , , requisitos] = offering.courses;
    const onlyAt = (course: typeof ed1, meetingTimes: string) => ({
      ...course,
      sections: [{ ...course.sections[0], meetingTimes }],
    });
    serve({
      sample: true,
      reviews,
      offering: {
        ...offering,
        courses: [onlyAt(ed1, "24T23"), onlyAt(requisitos, "4T3")],
      },
    });
    render(<Planner spawn={spawn} />);
    await choose("FGA0146");
    await choose("FGA0313");
    expect(await screen.findByText(/^Nenhuma grade possível/)).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Requisitos de Software (1 grade)" }),
    );
    expect(await screen.findByText("1 grade possível.")).toBeTruthy();
  });
  it("asks for a course first, and again when the last one leaves", async () => {
    window.history.replaceState(null, "", "/#s=disciplinas");
    render(<Planner spawn={spawn} />);
    const hint = /Busque por nome ou toque em “Quero pegar”/;
    expect(await screen.findByText(hint)).toBeTruthy();
    await choose("FGA0146");
    fireEvent.click(await screen.findByRole("button", { name: /^Tirar/ }));
    expect(screen.getByText(hint)).toBeTruthy();
    navigate("Grades");
    expect(screen.getByText(/Escolha ao menos uma disciplina/)).toBeTruthy();
  });
  it("leaves who the student avoids for last, says so, and carries it in the link", async () => {
    window.history.replaceState(null, "", "/#d=FGA0146&s=docentes");
    render(<Planner spawn={spawn} />);
    await opened();
    const lia = within(screen.getByRole("group", { name: "Lia Nogueira" }));
    fireEvent.click(lia.getByRole("button", { name: "Evitar" }));
    navigate("Grades");
    const list = within(
      await screen.findByRole("list", { name: "Melhores grades" }),
    );
    await waitFor(() => {
      const rows = list.getAllByRole("button", { name: /Grade #/ });
      expect(rows).toHaveLength(2);
      expect(rows[0].textContent).not.toMatch(/evitou/);
      expect(rows[1].textContent).toMatch(/Com quem você evitou: Lia Nogueira/);
    });
    expect(window.location.hash).toContain("o=FGA0146-e-LIA+NOGUEIRA");
    fireEvent.click(list.getAllByRole("button", { name: /Grade #/ })[1]);
    const week = within(screen.getByRole("region", { name: "Grade aberta" }));
    expect(week.getByText(/Com quem você evitou: Lia Nogueira/)).toBeTruthy();
    expect(week.getByText(/O link desta página leva também/)).toBeTruthy();
  });

  it("goes straight to the path when there is no professor to choose", async () => {
    window.history.replaceState(
      null,
      "",
      "/#d=CIC0135&c=gama.darcy-ribeiro&s=disciplinas",
    );
    render(<Planner spawn={spawn} />);
    await opened();
    fireEvent.click(
      await screen.findByRole("button", { name: /Achar minha grade/ }),
    );
    expect(window.location.hash).toMatch(/s=caminho/);
  });

  it("offers the way to the path only once a course is chosen", async () => {
    window.history.replaceState(null, "", "/#s=disciplinas");
    render(<Planner spawn={spawn} />);
    await opened();
    const next = () =>
      screen.queryByRole("button", { name: /Achar minha grade/ });
    expect(next()).toBeNull();
    await choose("FGA0146");
    expect(await screen.findByText(/grades possíveis\.$/)).toBeTruthy();
    expect(screen.getByText("1 disciplina")).toBeTruthy();
    expect(next()).toBeTruthy();
    navigate("Grades");
    expect(next()).toBeNull();
  });
  it("says when no course matches the search", async () => {
    window.history.replaceState(null, "", "/#s=disciplinas");
    render(<Planner spawn={spawn} />);
    fireEvent.change(await screen.findByRole("searchbox"), {
      target: { value: "zzz" },
    });
    expect(screen.getByText(/Nenhuma disciplina ofertada/)).toBeTruthy();
  });
  it("reports a search that broke", async () => {
    const broken = () => {
      const worker = {
        onerror: null as (() => void) | null,
        terminate: () => undefined,
        postMessage: () => queueMicrotask(() => worker.onerror?.()),
      };
      return worker as unknown as Worker;
    };
    render(<Planner spawn={broken} />);
    await choose("FGA0146");
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /A busca falhou/,
    );
  });

  it("keeps the choices in the address, and opens a shared one", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0146");
    navigate("Pesos");
    fireEvent.click(
      screen.getByRole("button", { name: "Subir Vagas sobrando" }),
    );
    expect(window.location.hash).toBe(
      "#d=FGA0146&p=seatsLeft.B&c=gama&s=prioridades",
    );
    cleanup();
    localStorage.clear();
    window.history.replaceState(null, "", "/#d=FGA0313~&t=morning&s=semana");
    render(<Planner spawn={spawn} />);
    await opened();
    navigate("Disciplinas");
    expect(
      await screen.findByRole("button", {
        name: "Tirar Requisitos de Software",
      }),
    ).toBeTruthy();
    navigate("Pesos");
    expect(
      (
        screen.getByRole("combobox", {
          name: /Turno preferido/,
        }) as HTMLSelectElement
      ).value,
    ).toBe("morning");
  });
  it("remembers the last choices in this browser", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0146");
    cleanup();
    window.history.replaceState(null, "", "/");
    render(<Planner spawn={spawn} />);
    await opened();
    navigate("Disciplinas");
    expect(
      await screen.findByRole("button", { name: /^Tirar Estruturas/ }),
    ).toBeTruthy();
  });
  it("changes the score when a priority moves", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0108");
    navigate("Grades");
    const list = await screen.findByRole("list", { name: "Melhores grades" });
    const before = list.textContent;
    navigate("Pesos");
    for (let i = 0; i < 4; i += 1) {
      fireEvent.click(
        screen.getByRole("button", { name: "Descer Sem sábado" }),
      );
    }
    expect(
      within(screen.getByRole("list", { name: "Não conta" })).getByText(
        "Sem sábado",
      ),
    ).toBeTruthy();
    navigate("Grades");
    await waitFor(() => expect(list.textContent).not.toBe(before));
  });
  it("pins a section, so every schedule has it", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0157");
    navigate("Semana");
    await screen.findByText("3 grades possíveis.");
    fireEvent.click(screen.getByRole("button", { name: /^Fixar/ }));
    expect(await screen.findByText("1 grade possível.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^Fixar/ }));
    expect(await screen.findByText("3 grades possíveis.")).toBeTruthy();
  });
  it("brings a favourite to the top of the list", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0157");
    navigate("Grades");
    const list = await screen.findByRole("list", { name: "Melhores grades" });
    fireEvent.click(within(list).getAllByRole("button")[2]);
    fireEvent.click(screen.getByRole("button", { name: /Favorita$/ }));
    expect(screen.getByText(/^Grade #03 ·/)).toBeTruthy();
    navigate("Grades");
    expect(within(list).getAllByRole("button")[0].textContent).toMatch(
      /★ Favorita/,
    );
  });
  it("opens the highest score as #1 even when a different favourite is listed first", async () => {
    window.history.replaceState(null, "", "/#d=FGA0157&g=FGA0157-03&s=semana");
    render(<Planner spawn={spawn} />);
    await screen.findByText(/^Grade #01 ·/);
    navigate("Grades");
    const list = screen.getByRole("list", { name: "Melhores grades" });
    const [first] = within(list).getAllByRole("button");
    expect(first.textContent).toMatch(/★ Favorita/);
    expect(
      within(list).getByRole("button", { pressed: true }).textContent,
    ).toContain("#01");
  });
  it("lets go of a slot to avoid even when a class covers it", async () => {
    window.history.replaceState(null, "", "/#d=FGA0313&e=0.4.0.0.0.0&s=semana");
    render(<Planner spawn={spawn} />);
    const chip = await screen.findByRole("button", {
      name: "Deixar de evitar Terça 10:00",
    });
    fireEvent.click(chip);
    expect(window.location.hash).toBe("#d=FGA0313&c=gama&s=semana");
  });
  it("says that a course is already on the list", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0146");
    fireEvent.change(screen.getByRole("searchbox"), {
      target: { value: "FGA0146" },
    });
    expect(screen.getByText(/já está na sua lista/)).toBeTruthy();
  });

  it("leaves a course already passed out of every schedule", async () => {
    localStorage.setItem(
      "gradear.transcript",
      JSON.stringify({ passed: ["FGA0146", "<x>"], pending: ["FGA0313"] }),
    );
    window.history.replaceState(null, "", "/#d=FGA0146,FGA0108&s=semana");
    render(<Planner spawn={spawn} />);
    await opened();
    navigate("Disciplinas");
    expect(await screen.findByText(/Já cursada: fica fora/)).toBeTruthy();
    expect(await screen.findByText("2 grades possíveis.")).toBeTruthy();
    fireEvent.click(
      within(screen.getByRole("complementary", { name: "Menu" })).getByRole(
        "button",
        { name: "Já cursei" },
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Corrigir a lista" }));
    fireEvent.click(
      screen.getByRole("button", { name: /Adicionar 1 pendente/ }),
    );
    expect(window.location.hash).toBe(
      "#d=FGA0146,FGA0108,FGA0313~&c=gama&s=historico",
    );
  });

  it("warns about a course in the address that has no section", async () => {
    window.history.replaceState(null, "", "/#d=FGA0146,ZZZ9999&s=semana");
    render(<Planner spawn={spawn} />);
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /Sem turma em 2027.1: ZZZ9999/,
    );
  });
  it("offers to let go of the pinned sections when nothing fits", async () => {
    // Both pinned sections meet on Tuesdays and Thursdays at 14:00.
    window.history.replaceState(
      null,
      "",
      "/#d=FGA0146,MAT0026&f=FGA0146-02,MAT0026-02&s=semana",
    );
    render(<Planner spawn={spawn} />);
    fireEvent.click(
      await screen.findByRole("button", { name: "Soltar as turmas fixadas" }),
    );
    expect(await screen.findByText(/^\d+ grades? possíve/)).toBeTruthy();
  });
  it("keeps working when the browser blocks storage", async () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    render(<Planner spawn={spawn} />);
    await choose("FGA0146");
    expect(await screen.findByText(/grades? possíve/)).toBeTruthy();
    vi.restoreAllMocks();
  });
  it("compares the schedules the student marks", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0157");
    navigate("Grades");
    const boxes = await screen.findAllByRole("checkbox", { name: "Comparar" });
    fireEvent.click(boxes[0]);
    expect(screen.getByText(/Marque mais uma grade/)).toBeTruthy();
    fireEvent.click(boxes[2]);
    fireEvent.click(screen.getByRole("button", { name: "Comparar grades" }));
    expect(
      screen.getAllByRole("columnheader", { name: "Grade 3" }),
    ).toHaveLength(3);
    expect(screen.getByRole("table", { name: "Docentes" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(1);
    expect(
      screen.getByRole("heading", { name: "Comparar 2 grades" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(screen.queryByRole("heading", { name: /Comparar/ })).toBeNull();
  });

  it("leaves the ratings out while they are not published", async () => {
    serve({ sample: false, reviewsPublished: false, offering, reviews: [] });
    render(<Planner spawn={spawn} />);
    await choose("FGA0157");
    await screen.findByText(/grades possíveis/);
    expect(screen.queryByText(/sem avaliação|didática|recomendam/i)).toBeNull();
    navigate("Pesos");
    const row = screen.getByText("Professores bem avaliados").closest("li");
    expect(row?.textContent).toMatch(/ainda não conta/);
  });

  describe("with two sections at the same times", () => {
    /** Structures of Data 1 gets a twin of section 02, with another professor. */
    const twice = JSON.parse(JSON.stringify(offering));
    const course = twice.courses.find(
      ({ code }: { code: string }) => code === "FGA0146",
    );
    course.sections.push({
      ...course.sections[1],
      id: "09",
      professors: ["NARA INVENTADA"],
      seats: { offered: 40, taken: 0 },
    });
    beforeEach(() => serve({ sample: true, offering: twice, reviews }));

    it("shows one schedule for both, counts the two and lets the student swap", async () => {
      window.history.replaceState(null, "", "/#d=FGA0146&s=semana");
      render(<Planner spawn={spawn} />);
      expect(
        await screen.findByText("3 grades possíveis. Estas são as 2 melhores."),
      ).toBeTruthy();
      fireEvent.click(
        screen.getByRole("button", {
          name: "Trocar pela turma 02 · Otto Braga",
        }),
      );
      expect(window.location.hash).toContain("a=FGA0146-02");
      expect(
        screen.getByRole("button", {
          name: "Trocar pela turma 09 · Nara Inventada",
        }),
      ).toBeTruthy();
    });
    it("opens the very section that a shared address names", async () => {
      window.history.replaceState(null, "", "/#d=FGA0146&a=FGA0146-02");
      render(<Planner spawn={spawn} />);
      expect(
        await screen.findByRole("button", {
          name: /Trocar pela turma 09/,
        }),
      ).toBeTruthy();
    });
  });

  it("says that there may be more when the search had to stop", async () => {
    const hurried = () => {
      const worker = spawn();
      worker.postMessage = () => {
        queueMicrotask(() =>
          worker.onmessage?.({
            data: { found: 0, complete: false, drops: [], schedules: [] },
          } as MessageEvent),
        );
      };
      return worker;
    };
    window.history.replaceState(null, "", "/#d=FGA0146&s=semana");
    render(<Planner spawn={hurried} />);
    expect(await screen.findByText(/combinações demais/)).toBeTruthy();
    expect(
      screen.queryByText(/virar “Se couber”|Nenhuma disciplina da lista/),
    ).toBeNull();
  });
});

describe("Where the site opens", () => {
  it("starts a first visit on the first screen", async () => {
    render(<Planner spawn={spawn} />);
    await opened();
    expect(
      screen.getByRole("heading", {
        name: "Sua grade sem choque de horário.",
      }),
    ).toBeTruthy();
  });
  it("takes who has courses to the guided path", async () => {
    window.history.replaceState(null, "", "/#d=FGA0146,FGA0157");
    render(<Planner spawn={spawn} />);
    await opened();
    expect(
      screen.getByRole("heading", { name: /Sua grade em cinco minutos/ }),
    ).toBeTruthy();
  });
  it("opens an old address with a schedule on its week", async () => {
    window.history.replaceState(null, "", "/#d=FGA0157&a=FGA0157-01");
    render(<Planner spawn={spawn} />);
    const week = within(
      await screen.findByRole("region", { name: "Grade aberta" }),
    );
    // Section 01 and not the best one, which is another.
    expect(
      week.getByRole("button", { name: /^Fixar .* turma 01$/ }),
    ).toBeTruthy();
  });
  it("says on the path what keeps schedules from appearing, with the way out", async () => {
    // Sections 02 of both meet on Tuesdays and Thursdays at 14:00.
    window.history.replaceState(
      null,
      "",
      "/#d=FGA0146,MAT0026,ZZZ9999&f=FGA0146-02,MAT0026-02&s=caminho",
    );
    render(<Planner spawn={spawn} />);
    expect(
      await screen.findByText(/Sem turma em 2027.1: ZZZ9999/),
    ).toBeTruthy();
    expect(
      await screen.findByRole("button", { name: "Soltar as turmas fixadas" }),
    ).toBeTruthy();
  });
  it("shows the week as a record too", async () => {
    window.history.replaceState(null, "", "/#d=FGA0157&s=semana");
    render(<Planner spawn={spawn} />);
    const week = within(
      await screen.findByRole("region", { name: "Grade aberta" }),
    );
    fireEvent.click(week.getByRole("button", { name: "Disco" }));
    expect(
      week.getByRole("button", { name: "Disco" }).getAttribute("aria-pressed"),
    ).toBe("true");
    expect(week.getByText(/de 100/)).toBeTruthy();
  });
});

describe("Moving between panels", () => {
  it("gives the focus to the title of the new panel", async () => {
    window.history.replaceState(null, "", "/#d=FGA0157&s=grades");
    render(<Planner spawn={spawn} />);
    await opened();
    navigate("Semana");
    const heading = await screen.findByRole("heading", { name: "Sua semana" });
    expect(document.activeElement).toBe(heading);
  });
  it("shows the offline notice above the screens that have their own layout", async () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    window.history.replaceState(null, "", "/#d=FGA0157&s=pronta");
    render(<Planner spawn={spawn} />);
    await opened();
    expect(screen.getByText(/sem internet/i)).toBeTruthy();
    vi.restoreAllMocks();
  });
});

describe("Planner with several campuses", () => {
  const section = (id: string, campus: string, meetingTimes: string) => ({
    id,
    professors: ["ANA"],
    meetingTimes,
    campus,
    room: null,
    seats: null,
  });
  const course = (code: string, name: string, sections: unknown[]) => ({
    code,
    name,
    hours: 60,
    sections,
  });
  const twoCampuses = {
    ...offering,
    courses: [
      course("MAT0025", "CALCULO 1", [
        section("01", "gama", "35M12"),
        section("02", "darcy-ribeiro", "24T23"),
        section("03", "unknown", "46M34"),
      ]),
      course("FIS0001", "FISICA 1", [section("01", "darcy-ribeiro", "24M45")]),
    ],
  };
  beforeEach(() => serve({ sample: false, offering: twoCampuses, reviews }));

  it("keeps the sections of campuses nobody accepted out of the schedules", async () => {
    window.history.replaceState(null, "", "/#d=MAT0025&s=semana");
    render(<Planner spawn={spawn} />);
    await screen.findByRole("region", { name: "Grade aberta" });
    expect(await screen.findByText(/^2 grades possíveis/)).toBeTruthy();
  });

  it("brings the other campus in when the student accepts it, and writes it in the address", async () => {
    window.history.replaceState(null, "", "/#d=MAT0025&s=campus");
    render(<Planner spawn={spawn} />);
    fireEvent.click(
      await screen.findByRole("button", { name: /Darcy Ribeiro/ }),
    );
    expect(window.location.hash).toContain("c=gama.darcy-ribeiro");
    expect(await screen.findByText(/^3 grades possíveis/)).toBeTruthy();
  });

  it("offers the campus of a course that has no section at the accepted one", async () => {
    window.history.replaceState(null, "", "/#d=FIS0001&s=disciplinas");
    render(<Planner spawn={spawn} />);
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /Sem turma no campus aceito: FIS0001/,
    );
    fireEvent.click(
      (
        await screen.findAllByRole("button", { name: "Aceitar Darcy Ribeiro" })
      )[0],
    );
    expect(window.location.hash).toContain("c=gama.darcy-ribeiro");
    expect(screen.queryByText(/Sem turma em Gama/)).toBeNull();
  });

  it("opens a shared address with the campus already accepted", async () => {
    window.history.replaceState(
      null,
      "",
      "/#d=FIS0001&c=darcy-ribeiro&s=semana",
    );
    render(<Planner spawn={spawn} />);
    expect(
      await screen.findByRole("region", { name: "Grade aberta" }),
    ).toBeTruthy();
    window.location.hash = window.location.hash.replace("s=semana", "s=campus");
    expect(
      (await screen.findByRole("button", { name: /Gama/ })).getAttribute(
        "aria-pressed",
      ),
    ).toBe("false");
  });

  it("gives no schedule when a required course has no section at the accepted campus", async () => {
    window.history.replaceState(null, "", "/#d=MAT0025,FIS0001&s=grades");
    render(<Planner spawn={spawn} />);
    expect(
      await screen.findByText(/Nenhuma grade possível com todas/),
    ).toBeTruthy();
    expect(screen.queryByRole("list", { name: "Melhores grades" })).toBeNull();
    const alert = within(screen.getByRole("alert"));
    expect(
      alert.getByRole("button", { name: "Aceitar Darcy Ribeiro" }),
    ).toBeTruthy();
  });

  it("goes on without a course marked 'Se couber' that has no section there, and says so", async () => {
    window.history.replaceState(null, "", "/#d=MAT0025,FIS0001~&s=semana");
    render(<Planner spawn={spawn} />);
    await screen.findByRole("region", { name: "Grade aberta" });
    expect(screen.getByRole("alert").textContent).toMatch(/FIS0001/);
  });

  it("lets go of the sections pinned at a campus the student turns away", async () => {
    window.history.replaceState(
      null,
      "",
      "/#d=MAT0025&c=gama.darcy-ribeiro&f=MAT0025-02&s=campus",
    );
    render(<Planner spawn={spawn} />);
    fireEvent.click(
      await screen.findByRole("button", { name: /Darcy Ribeiro/ }),
    );
    expect(window.location.hash).not.toContain("f=");
    fireEvent.click(screen.getByRole("button", { name: /Darcy Ribeiro/ }));
    expect(window.location.hash).toContain("c=gama.darcy-ribeiro");
    expect(window.location.hash).not.toContain("f=");
  });

  it("keeps pins of campuses that are still accepted", async () => {
    window.history.replaceState(
      null,
      "",
      "/#d=MAT0025&c=gama.darcy-ribeiro&f=MAT0025-01&s=campus",
    );
    render(<Planner spawn={spawn} />);
    fireEvent.click(
      await screen.findByRole("button", { name: /Darcy Ribeiro/ }),
    );
    expect(window.location.hash).toContain("f=MAT0025-01");
  });

  it("does not show an old schedule of a campus just turned away while it searches again", async () => {
    const asked: PlanRequest[] = [];
    const answers: ((data: unknown) => void)[] = [];
    const slow = () =>
      ({
        postMessage: (request: PlanRequest) => {
          asked.push(request);
        },
        terminate: () => undefined,
        set onmessage(callback: (event: { data: unknown }) => void) {
          answers.push((data) => callback({ data }));
        },
        onerror: null,
      }) as unknown as Worker;
    window.history.replaceState(
      null,
      "",
      "/#d=MAT0025&c=gama.darcy-ribeiro&a=MAT0025-02&s=semana",
    );
    render(<Planner spawn={slow} />);
    await vi.waitFor(() => expect(asked).toHaveLength(1));
    answers[0](plan(asked[0], travelMinutes));
    const week = await screen.findByRole("region", { name: "Grade aberta" });
    expect(week.textContent).toContain("Darcy Ribeiro");
    window.location.hash = window.location.hash.replace("s=semana", "s=campus");
    fireEvent.click(
      await screen.findByRole("button", { name: /Darcy Ribeiro/ }),
    );
    window.location.hash = window.location.hash.replace("s=campus", "s=semana");
    await vi.waitFor(() => expect(asked.length).toBeGreaterThan(1));
    const open = screen.queryByRole("region", { name: "Grade aberta" });
    expect(open?.textContent ?? "").not.toContain("Darcy Ribeiro");
  });
});

describe("After the enrollment result", () => {
  /** The sample with one course of two sections at different times, and the seats of each. */
  const withSeats = (taken: Record<string, number>) => ({
    ...offering,
    courses: offering.courses.map((course) => ({
      ...course,
      sections: course.sections.map((section) => ({
        ...section,
        seats: {
          offered: 10,
          taken: taken[`${course.code}-${section.id}`] ?? 0,
          at: "2027-03-05",
        },
      })),
    })),
  });
  const ids = offering.courses
    .find(({ code }) => code === "FGA0157")!
    .sections.map(({ id }) => id);
  const open = async (taken: Record<string, number>, hash: string) => {
    serve({ sample: true, offering: withSeats(taken), reviews });
    window.history.replaceState(null, "", `/#${hash}`);
    render(<Planner spawn={spawn} />);
    await opened();
  };

  it("leaves a full section out while another one has a seat", async () => {
    await open({ [`FGA0157-${ids[0]}`]: 10 }, "d=FGA0157&s=grades");
    expect(
      await screen.findByText(
        new RegExp(`^${ids.length - 1} grades? poss[ií]ve(l|is)`),
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/Todas as turmas estão lotadas/)).toBeNull();
  });

  it("keeps a course whose sections are all full, and says it", async () => {
    await open(
      Object.fromEntries(ids.map((id) => [`FGA0157-${id}`, 10])),
      "d=FGA0157&s=grades",
    );
    expect(
      await screen.findByText(new RegExp(`^${ids.length} grades possíveis`)),
    ).toBeTruthy();
    expect(
      screen.getByText(/Todas as turmas estão lotadas/).textContent,
    ).toContain("FGA0157");
  });

  it("does not bring the full section of the open schedule back to the search", async () => {
    await open(
      { [`FGA0157-${ids[0]}`]: 10 },
      `d=FGA0157&s=grades&a=FGA0157-${ids[0]}`,
    );
    expect(
      await screen.findByText(
        new RegExp(`^${ids.length - 1} grades? poss[ií]ve(l|is)`),
      ),
    ).toBeTruthy();
  });

  it("marks a granted section that is now full and pins it, required", async () => {
    await open(
      { [`FGA0157-${ids[0]}`]: 10 },
      `d=FGA0157~&s=pronta&a=FGA0157-${ids[0]}`,
    );
    fireEvent.click(
      await screen.findByRole("checkbox", {
        name: new RegExp(`Turma ${ids[0]} deferida`),
      }),
    );
    fireEvent.click(
      screen.getByRole("button", { name: "Montar o resto da grade" }),
    );
    await waitFor(() =>
      expect(window.location.hash).toBe(
        `#d=FGA0157&f=FGA0157-${ids[0]}&c=gama&s=grades`,
      ),
    );
    expect(await screen.findByText(/^1 grade possível/)).toBeTruthy();
  });
});
