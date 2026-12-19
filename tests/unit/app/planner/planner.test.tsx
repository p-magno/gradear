// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import Home from "../../../../src/app/page";
import { Planner } from "../../../../src/app/planner/planner";
import { type PlanRequest, plan } from "../../../../src/planner/plan";

const sampleOf = (name: string) =>
  JSON.parse(readFileSync(`data/sample/${name}.json`, "utf8"));
const offering = sampleOf("offering");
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
async function choose(query: string, name: RegExp) {
  fireEvent.change(await screen.findByRole("searchbox"), {
    target: { value: query },
  });
  fireEvent.click(screen.getByRole("button", { name }));
}

beforeEach(() => serve({ sample: true, offering, reviews }));
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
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

  it("finds a course without accents and ranks its schedules", async () => {
    render(<Planner spawn={spawn} />);
    await choose("calculo", /MAT0026/);
    await choose("FGA0146", /Estruturas de Dados 1/);
    expect(await screen.findByText(/grades possíveis\.$/)).toBeTruthy();
    const cards = within(
      screen.getByRole("list", { name: "Melhores grades" }),
    ).getAllByRole("button");
    const scores = cards.map((card) => Number.parseInt(card.textContent ?? ""));
    expect(scores).toEqual([...scores].sort((a, b) => b - a));
    expect(cards[0].getAttribute("aria-pressed")).toBe("true");
  });
  it("shows where the score of the chosen schedule comes from", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0108", /Matemática Discreta 2/);
    const list = await screen.findByRole("list", { name: "Melhores grades" });
    expect(screen.getByText("Sem aula no sábado")).toBeTruthy();
    fireEvent.click(within(list).getAllByRole("button")[1]);
    expect(screen.getByText("Tem aula no sábado")).toBeTruthy();
  });
  it("shows what each source says of the professor, and counts it in the score", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0157", /Probabilidade/);
    expect(
      await screen.findByText(
        "UnDb: didática 4,7 de 5, 93% recomendam · 14 avaliações",
      ),
    ).toBeTruthy();
    expect(screen.getByText("Professores bem avaliados")).toBeTruthy();
  });
  it("is neutral about a professor without reviews, and says when they are few", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0313", /Requisitos/);
    const list = await screen.findByRole("list", { name: "Melhores grades" });
    expect(screen.getByText(/4 avaliações \(poucas\)/)).toBeTruthy();
    fireEvent.click(within(list).getAllByRole("button")[1]);
    expect(screen.getByText(/sem avaliações/)).toBeTruthy();
  });
  it("offers more schedules when a course becomes optional", async () => {
    render(<Planner spawn={spawn} />);
    await choose("FGA0313", /Requisitos/);
    await choose("FGA0146", /Estruturas/);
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
    await choose("FGA0146", /Estruturas/);
    await choose("FGA0313", /Requisitos/);
    expect(
      await screen.findByText(/Nenhuma grade possível .*“Se couber”/),
    ).toBeTruthy();
  });
  it("asks for a course first, and again when the last one leaves", async () => {
    render(<Planner spawn={spawn} />);
    const hint = /Escolha ao menos uma disciplina/;
    expect(await screen.findByText(hint)).toBeTruthy();
    await choose("FGA0146", /Estruturas/);
    fireEvent.click(await screen.findByRole("button", { name: /^Tirar/ }));
    expect(screen.getByText(hint)).toBeTruthy();
  });
  it("says when no course matches the search", async () => {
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
    await choose("FGA0146", /Estruturas/);
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /A busca falhou/,
    );
  });
});
