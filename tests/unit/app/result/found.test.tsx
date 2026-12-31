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
import { Planner } from "../../../../src/app/planner/planner";
import { type PlanRequest, plan } from "../../../../src/planner/plan";

const sampleOf = (name: string) =>
  JSON.parse(readFileSync(`data/sample/${name}.json`, "utf8"));
const offering = withFreshSeats(sampleOf("offering"));
const reviews = [sampleOf("reviews-undb")];

/** The real search, on the same thread. */
class FakeWorker {
  onmessage: ((event: { data: unknown }) => void) | null = null;
  terminate() {}
  postMessage(request: PlanRequest) {
    queueMicrotask(() =>
      this.onmessage?.({ data: plan(request, travelMinutes) }),
    );
  }
}

/** A search that is still going on when the test ends. */
class SlowWorker extends FakeWorker {
  override postMessage() {}
}

const COURSES = "FGA0146,FGA0157,FGA0313";
const SLOW = 30_000;

async function open(panel: string) {
  window.history.replaceState(null, "", `/#d=${COURSES}&s=${panel}`);
  await visit();
}
/** The page as the browser opens it: with the address and what is saved, and nothing else. */
async function visit() {
  render(<Planner />);
  await screen.findByRole("navigation", { name: "Principal" });
  await act(async () => undefined);
}

const button = (name: RegExp | string) => screen.getByRole("button", { name });
const click = (name: RegExp | string) => fireEvent.click(button(name));
const enabled = (name: RegExp | string) =>
  waitFor(() => expect(button(name)).toHaveProperty("disabled", false));
/** The rail and the menu have buttons of the same name. */
function visitFrom(nav: "rail" | "menu", name: string) {
  const place =
    nav === "rail"
      ? screen.getByRole("navigation", { name: "Principal" })
      : screen.getByRole("complementary", { name: "Menu" });
  fireEvent.click(within(place).getByRole("button", { name }));
}

const found = () => screen.findByRole("heading", { name: "Achou!" });
const chosen = () => screen.findByRole("heading", { name: "Grade escolhida" });
const noParty = () => expect(screen.queryByText("ACHOOU!")).toBeNull();

async function lastQuestion(view: "Baralho" | "Por horário") {
  await open("caminho");
  await enabled(/Começar/);
  click(/Começar/);
  await screen.findByRole("heading", { name: /não pode faltar/ });
  click(/Continuar/);
  await screen.findByRole("heading", { name: /estraga/ });
  await enabled(/Ver finalistas/);
  click(/Ver finalistas/);
  await screen.findByText(/Pergunta 3 de 3/);
  click(view);
}
async function fromTheQuestions() {
  await lastQuestion("Por horário");
  await waitFor(() => expect(button(/Ficar com a melhor/)).toBeTruthy());
  click(/Ficar com a melhor/);
}
async function pickOnTheList(row = 1) {
  const list = await screen.findByRole("list", { name: "Melhores grades" });
  fireEvent.click(
    within(list).getAllByRole("button", { name: /Grade #/ })[row],
  );
  await screen.findByRole("heading", { name: "Sua semana" });
}

/** The shortest way to a choice: the list, and then the screen of the chosen schedule. */
async function fromTheList() {
  await open("grades");
  await pickOnTheList();
  visitFrom("menu", "Grade escolhida");
}
/** Takes the first section that has a backup to it, and says which address it left. */
async function swapOne() {
  const before = window.location.hash;
  for (const plan of screen.getAllByRole("button", { name: /^Plano B para/ })) {
    fireEvent.click(plan);
    const swap = screen.queryByRole("button", { name: /^Trocar para a turma/ });
    if (swap) {
      fireEvent.click(swap);
      break;
    }
    click("Fechar");
  }
  await waitFor(() => expect(window.location.hash).not.toBe(before));
}
/** A week the student kept before, as the device holds it. */
const keep = (week: string) =>
  localStorage.setItem(
    "gradear.kept",
    JSON.stringify({ term: "2027.1", weeks: [week] }),
  );
/** Stays with the kept week, on the last screen, and waits for the address to name it. */
async function takeTheKept(week: string) {
  const named = `a=${week.replaceAll("+", ".")}`;
  expect(window.location.hash).not.toContain(named);
  click("1 guardada");
  click("Ficar com a guardada 1");
  await waitFor(() => expect(window.location.hash).toContain(named));
}
/** From the panel of the courses, takes this many off the list. */
async function takeOff(count: number) {
  visitFrom("rail", "Disciplinas");
  for (let left = 0; left < count; left += 1) {
    const list = await screen.findByRole("list", {
      name: "Disciplinas escolhidas",
    });
    fireEvent.click(within(list).getAllByRole("button", { name: /^Tirar/ })[0]);
    await act(async () => undefined);
  }
}

beforeAll(() => {
  // jsdom does not open dialogs by itself.
  HTMLDialogElement.prototype.showModal ??= function () {
    this.setAttribute("open", "");
  };
  HTMLDialogElement.prototype.close ??= function () {
    this.removeAttribute("open");
    this.dispatchEvent(new Event("close"));
  };
});
beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({ sample: true, offering, reviews }),
    }),
  );
  vi.stubGlobal("Worker", FakeWorker);
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("the title when the student has just chosen", () => {
  it(
    "celebrates what the questions left, and takes the focus",
    async () => {
      await fromTheQuestions();
      const title = await found();
      expect(within(title).getByText("ACHOOU!")).toBeTruthy();
      await waitFor(() => expect(document.activeElement).toBe(title));
      expect(screen.getByText(/^Grade #1 · nota \d+$/)).toBeTruthy();
    },
    SLOW,
  );

  it(
    "celebrates the card of the deck",
    async () => {
      await lastQuestion("Baralho");
      await enabled(/Ficar com esta/);
      click(/Ficar com esta/);
      expect(await found()).toBeTruthy();
    },
    SLOW,
  );

  it(
    "celebrates the one picked on the list, when its screen opens",
    async () => {
      await fromTheList();
      await waitFor(async () =>
        expect(document.activeElement).toBe(await found()),
      );
    },
    SLOW,
  );

  it(
    "celebrates the one picked after comparing two of the list",
    async () => {
      await open("grades");
      const list = await screen.findByRole("list", { name: "Melhores grades" });
      const boxes = within(list).getAllByRole("checkbox");
      fireEvent.click(boxes[0]);
      fireEvent.click(boxes[1]);
      click("Comparar grades");
      await screen.findByRole("heading", { name: "Comparar 2 grades" });
      click("Fechar");
      await pickOnTheList();
      visitFrom("menu", "Grade escolhida");
      expect(await found()).toBeTruthy();
    },
    SLOW,
  );

  it(
    "celebrates the one picked after comparing the kept weeks",
    async () => {
      await lastQuestion("Baralho");
      for (const count of ["1 guardada", "2 guardadas"]) {
        await enabled("Guardar");
        click("Guardar");
        await screen.findByRole("button", { name: count });
      }
      click("2 guardadas");
      const dialog = within(screen.getByRole("dialog"));
      fireEvent.click(dialog.getByLabelText("Comparar a guardada 1"));
      fireEvent.click(dialog.getByLabelText("Comparar a guardada 2"));
      fireEvent.click(
        dialog.getByRole("button", { name: "Comparar 2 guardadas" }),
      );
      fireEvent.click(
        dialog.getAllByRole("button", { name: "Fechar" }).at(-1)!,
      );
      fireEvent.click(
        dialog.getByRole("button", { name: "Ficar com a guardada 2" }),
      );
      expect(await found()).toBeTruthy();
    },
    SLOW,
  );

  it(
    "says it once: not after a reload, and nothing of it is saved",
    async () => {
      await fromTheList();
      await found();
      const { hash } = window.location;
      const saved = JSON.stringify({ ...localStorage, ...sessionStorage });
      expect(hash + saved).not.toMatch(/achou|found|fresh|picked/i);
      cleanup();
      await visit();
      await chosen();
      noParty();
      expect(window.location.hash).toBe(hash);
    },
    SLOW,
  );

  it(
    "says it once: not after leaving the screen and coming back",
    async () => {
      await fromTheList();
      await found();
      visitFrom("rail", "Semana");
      await screen.findByRole("heading", { name: "Sua semana" });
      visitFrom("menu", "Grade escolhida");
      const title = await chosen();
      noParty();
      await waitFor(() => expect(document.activeElement).toBe(title));
    },
    SLOW,
  );

  it(
    "keeps the same title when a section gives way to its backup",
    async () => {
      await fromTheList();
      const title = await found();
      await swapOne();
      // The very same element: a new one would come in moving again.
      expect(await found()).toBe(title);
    },
    SLOW,
  );

  it(
    "keeps the same title when the student stays with a kept week",
    async () => {
      const week = "FGA0146-01+FGA0157-01+FGA0313-01";
      keep(week);
      await fromTheList();
      const title = await found();
      await takeTheKept(week);
      expect(await found()).toBe(title);
    },
    SLOW,
  );

  it(
    "celebrates while the schedules are still being searched again",
    async () => {
      await open("grades");
      await pickOnTheList();
      vi.stubGlobal("Worker", SlowWorker);
      visitFrom("rail", "Pesos");
      fireEvent.click(screen.getAllByRole("button", { name: /^Descer/ })[0]);
      visitFrom("menu", "Grade escolhida");
      expect(await found()).toBeTruthy();
      expect(screen.getByRole("main").getAttribute("aria-busy")).toBe("true");
    },
    SLOW,
  );
});

describe("the title when nothing was just chosen", () => {
  it(
    "does not celebrate a swap on a schedule opened again",
    async () => {
      await open("pronta");
      await chosen();
      await swapOne();
      await chosen();
      noParty();
    },
    SLOW,
  );

  it(
    "does not celebrate a look at the one already chosen, on the list",
    async () => {
      await fromTheList();
      await found();
      visitFrom("rail", "Grades");
      await pickOnTheList();
      visitFrom("menu", "Grade escolhida");
      await chosen();
      noParty();
    },
    SLOW,
  );

  it(
    "does not celebrate the best one, opened by the steps with no choice made",
    async () => {
      await open("disciplinas");
      await enabled(/Levar ao SIGAA/);
      click(/Levar ao SIGAA/);
      await chosen();
      noParty();
    },
    SLOW,
  );

  it(
    "does not celebrate another schedule in the place of one that no longer fits",
    async () => {
      await open("grades");
      await pickOnTheList();
      await takeOff(1);
      await enabled(/Levar ao SIGAA/);
      click(/Levar ao SIGAA/);
      await chosen();
      noParty();
    },
    SLOW,
  );

  it(
    "does not start to celebrate in the middle of a visit, with a backup",
    async () => {
      await open("grades");
      await pickOnTheList();
      await takeOff(1);
      visitFrom("menu", "Grade escolhida");
      const title = await chosen();
      await swapOne();
      expect(await chosen()).toBe(title);
      noParty();
    },
    SLOW,
  );

  it(
    "does not start to celebrate in the middle of a visit, with a kept week",
    async () => {
      const week = "FGA0157-01+FGA0313-01";
      keep(week);
      await open("grades");
      await pickOnTheList();
      await takeOff(1);
      visitFrom("menu", "Grade escolhida");
      const title = await chosen();
      await takeTheKept(week);
      expect(await chosen()).toBe(title);
      noParty();
    },
    SLOW,
  );

  it(
    "does not celebrate a choice that no longer fits while the search still shows it",
    async () => {
      await open("grades");
      await pickOnTheList();
      vi.stubGlobal("Worker", SlowWorker);
      await takeOff(1);
      visitFrom("menu", "Grade escolhida");
      expect(await chosen()).toBeTruthy();
      noParty();
      expect(screen.getByRole("main").getAttribute("aria-busy")).toBe("true");
    },
    SLOW,
  );

  it(
    "forgets the choice that left with the example of the tour",
    async () => {
      window.history.replaceState(null, "", "/");
      await visit();
      visitFrom("menu", "Conhecer o site");
      visitFrom("rail", "Grades");
      await pickOnTheList();
      click("Sair");
      await waitFor(() => expect(window.location.hash).not.toMatch(/[#&]a=/));
      visitFrom("rail", "Disciplinas");
      fireEvent.change(await screen.findByRole("searchbox"), {
        target: { value: "FGA0146" },
      });
      click(/^FGA0146/);
      await enabled(/Levar ao SIGAA/);
      click(/Levar ao SIGAA/);
      await chosen();
      noParty();
    },
    SLOW,
  );

  it(
    "keeps the name of the screen when no schedule is open",
    async () => {
      await open("grades");
      await pickOnTheList();
      await takeOff(3);
      visitFrom("menu", "Grade escolhida");
      await chosen();
      noParty();
      expect(screen.getByText("Ainda não há uma grade aberta.")).toBeTruthy();
    },
    SLOW,
  );
});
