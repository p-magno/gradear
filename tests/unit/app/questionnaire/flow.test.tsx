// @vitest-environment jsdom
import {
  act,
  cleanup,
  renderHook,
  screen,
  fireEvent,
} from "@testing-library/react";
import { renderPlanner as render } from "../../../fixtures/render-planner";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { readOffering } from "../../../../src/adapters/unb/offering";
import { readReviews } from "../../../../src/adapters/unb/reviews";
import { WorkspaceProvider } from "../../../../src/app/planner/workspace";
import { setTour } from "../../../../src/app/tour/state";
import { type PlanRequest, plan } from "../../../../src/planner/plan";
import { useRecord } from "../../../../src/app/planner/use-transcript";
import { Invite } from "../../../../src/app/questionnaire/invite";
import { DeleteForm } from "../../../../src/app/questionnaire/delete-form";
import { type Taken } from "../../../../src/questionnaire/eligible";
import {
  QUESTIONS,
  COMMENT_HINT,
} from "../../../../src/questionnaire/questions";
import { loadAsked, saveAsked } from "../../../../src/questionnaire/state";

const course: Taken = {
  code: "TST0001",
  name: "Teste",
  term: "2026.2",
  status: "approved",
  professors: ["Fulano Inventado"],
  mention: "MS",
};
const key = "TST0001|FULANO INVENTADO";
const request = vi.fn();
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE", "1");
  vi.stubGlobal("fetch", request);
  vi.useFakeTimers({ now: new Date("2026-12-28T15:00:00Z") });
});
afterEach(() => {
  cleanup();
  setTour(null);
  vi.useRealTimers();
  localStorage.clear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  request.mockReset();
  window.history.replaceState(null, "", "/");
});
/** The calendar waits a moment before it speaks. */
const wait = (ms = 1500) => act(() => vi.advanceTimersByTimeAsync(ms));
const invite = (taken: readonly Taken[], calm = true) => (
  <Invite
    taken={taken}
    reviewCount={(code) => (code === "TST0002" ? 3 : 0)}
    termEnd={() => new Date(0)}
    calm={calm}
  />
);
async function show(item = course, others: readonly Taken[] = []) {
  const view = render(
    invite([item, { ...course, code: "TST0002", name: "Popular" }, ...others]),
  );
  await wait();
  return view;
}
function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}
const other: Taken = {
  ...course,
  code: "TST0003",
  name: "Outra",
  professors: ["Beltrana Inventada"],
};
const otherKey = "TST0003|BELTRANA INVENTADA";
const HELLO = /^Oi! Você já teve aula com/;
const WHICH = "De qual aula você quer falar?";
const dialog = () => screen.getByRole("dialog");
const talking = (name: string | RegExp) =>
  screen.queryByRole("dialog", { name });
const escape = () => fireEvent.keyDown(dialog(), { key: "Escape" });
it("hides the invitation by default", async () => {
  vi.stubEnv("NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE", undefined);
  await show();
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("waits for a moment of calm before it speaks", async () => {
  const view = render(invite([course], false));
  await wait(10_000);
  expect(screen.queryByRole("dialog")).toBeNull();
  view.rerender(invite([course]));
  await wait(1499);
  expect(screen.queryByRole("dialog")).toBeNull();
  await wait(1);
  expect(talking(HELLO)).toBeTruthy();
  expect(loadAsked()).toEqual({ never: false, snoozed: [], answered: [] });
});
it("goes back to waiting when the student looks away before answering", async () => {
  const view = await show();
  view.rerender(invite([course], false));
  expect(screen.queryByRole("dialog")).toBeNull();
  view.rerender(invite([course]));
  expect(screen.queryByRole("dialog")).toBeNull();
  await wait();
  expect(talking(HELLO)).toBeTruthy();
  expect(loadAsked().snoozed).toEqual([]);
});
it("does not speak over an open window, and comes when it closes", async () => {
  const over = document.body.appendChild(document.createElement("dialog"));
  over.setAttribute("open", "");
  await show();
  await wait(5000);
  expect(screen.queryByRole("dialog", { name: HELLO })).toBeNull();
  over.remove();
  await wait();
  expect(talking(HELLO)).toBeTruthy();
});
it("follows who is answering to any screen, losing nothing", async () => {
  request.mockResolvedValue(
    Response.json({ code: "CODIGOINVENTADO123" }, { status: 201 }),
  );
  const view = await show();
  click("Claro, vamos lá!");
  click(QUESTIONS[0].options[0].label);
  view.rerender(invite([course], false));
  expect(dialog().textContent).toContain("2 de 10");
  for (const { options } of QUESTIONS.slice(1)) click(options[0].label);
  click("Enviar");
  await wait(0);
  view.rerender(invite([course]));
  expect(screen.getByText("CODIGOINVENTADO123")).toBeTruthy();
});
it("is a talk at the foot of the screen, not a wall, and takes no focus", async () => {
  const modal = vi.fn();
  HTMLDialogElement.prototype.showModal = modal;
  render(<button type="button">antes</button>);
  const before = screen.getByRole("button", { name: "antes" });
  before.focus();
  await show();
  expect(dialog().tagName).not.toBe("DIALOG");
  expect(dialog().getAttribute("aria-modal")).toBeNull();
  expect(modal).not.toHaveBeenCalled();
  expect(document.activeElement).toBe(before);
});
it("takes the focus along once the student is answering", async () => {
  await show(course, [other]);
  const focused = () => document.activeElement?.textContent;
  click("Claro, vamos lá!");
  expect(focused()).toContain(WHICH);
  click("Teste · Fulano Inventado");
  expect(document.activeElement?.id).toBe("talk-says");
});
it("says what is kept and what is sent before anything", async () => {
  await show();
  click("O que vocês guardam de mim?");
  expect(
    talking("Seu histórico fica neste aparelho. Só vai o que você responder."),
  ).toBeTruthy();
  expect(dialog().textContent).toContain(
    "Nunca o seu nome nem a sua matrícula.",
  );
  expect(request).not.toHaveBeenCalled();
  click("Entendi, vamos lá!");
  expect(dialog().textContent).toContain("1 de 10");
});
it("lets the student pick the class to tell about", async () => {
  await show(course, [other]);
  expect(talking(/2 docentes/)).toBeTruthy();
  expect(screen.queryByText(/Popular/)).toBeNull();
  click("Claro, vamos lá!");
  expect(talking(WHICH)).toBeTruthy();
  expect(screen.queryByRole("button", { name: /Popular/ })).toBeNull();
  click("Outra · Beltrana Inventada");
  expect(dialog().textContent).toContain("Outra · Beltrana Inventada");
});
it("goes back one question, and from the first one to the classes", async () => {
  await show(course, [other]);
  click("Claro, vamos lá!");
  click("Teste · Fulano Inventado");
  click(QUESTIONS[0].options[0].label);
  expect(dialog().textContent).toContain("2 de 10");
  click("Voltar uma pergunta");
  expect(dialog().textContent).toContain("1 de 10");
  click("Escolher outra disciplina");
  expect(talking(WHICH)).toBeTruthy();
  expect(loadAsked().snoozed).toEqual([]);
});
it("snoozes only the eligible pairs", async () => {
  await show();
  expect(talking(/1 docente /)).toBeTruthy();
  click("Agora não");
  expect(loadAsked().snoozed).toEqual([key]);
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("remembers a permanent dismissal", async () => {
  await show();
  click("Não perguntar de novo");
  expect(loadAsked().never).toBe(true);
  cleanup();
  await show();
  expect(screen.queryByRole("dialog")).toBeNull();
});
function answer() {
  for (const { options } of QUESTIONS) click(options[0].label);
}
it("omits consent for enrolled courses", async () => {
  await show({ ...course, status: "enrolled" });
  click("Claro, vamos lá!");
  answer();
  expect(screen.getByRole("button", { name: "Enviar" })).toBeTruthy();
  expect(screen.queryByRole("checkbox")).toBeNull();
});
it("offers only to put off on the first question of the only class", async () => {
  await show();
  click("Claro, vamos lá!");
  expect(
    screen.queryByRole("button", { name: "Escolher outra disciplina" }),
  ).toBeNull();
  click("Agora não");
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(loadAsked().snoozed).toEqual([key]);
});
it("sends nothing before the last screen", async () => {
  await show();
  click("Claro, vamos lá!");
  answer();
  expect(request).not.toHaveBeenCalled();
});
it.each([false, true])(
  "sends only consented fields (result %s)",
  async (consent) => {
    request.mockResolvedValue(
      Response.json({ code: "CODIGOINVENTADO123" }, { status: 201 }),
    );
    await show();
    click("Claro, vamos lá!");
    answer();
    expect(screen.getByText(COMMENT_HINT)).toBeTruthy();
    expect(
      screen.getByText(
        "Vai para o Gradear: professor, disciplina, período, as suas respostas e o comentário. Não vai: nome, matrícula nem o histórico. O IP não é guardado: só limita envios repetidos (veja Privacidade). O comentário é reescrito e revisado antes de aparecer.",
      ),
    ).toBeTruthy();
    const trap = document.querySelector('input[name="website"]');
    expect(trap).toMatchObject({ tabIndex: -1, autocomplete: "off" });
    expect(trap?.getAttribute("aria-hidden")).toBe("true");
    const box = screen.getByRole("checkbox", {
      name: "Enviar também o meu resultado nesta disciplina: professor, disciplina, período, situação (aprovado ou reprovado) e menção. Nunca o meu nome nem a minha matrícula. Serve para uma taxa de aprovação provisória.",
    });
    expect(box).toHaveProperty("checked", false);
    if (consent) fireEvent.click(box);
    click("Enviar");
    await wait(0);
    expect(screen.getByText("CODIGOINVENTADO123")).toBeTruthy();
    expect(
      screen.getByText(
        "Guarde este código. Com ele você pede para apagar esta resposta em Privacidade.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Ela entra na contagem a partir de domingo, 03/01. A nota só aparece com três respostas, e o comentário, depois de revisado.",
      ),
    ).toBeTruthy();
    click("Copiar código");
    await wait(0);
    expect(screen.getByText(/copiar manualmente/)).toBeTruthy();
    expect(
      screen.queryByRole("button", { name: "Contar de outra disciplina" }),
    ).toBeNull();
    click("Terminar");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(loadAsked().answered).toEqual([key]);
    const [url, init] = request.mock.calls[0];
    expect(url).toBe("/api/questionnaire");
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body)).toEqual({
      course: course.code,
      professor: course.professors[0],
      term: course.term,
      website: "",
      answers: Object.fromEntries(
        QUESTIONS.map((q) => [q.id, q.options[0].value]),
      ),
      ...(consent && { result: { status: "approved", mention: "MS" } }),
    });
  },
);
it("sends nothing when another tab already told of the same class", async () => {
  await show(course, [other]);
  click("Claro, vamos lá!");
  click("Teste · Fulano Inventado");
  answer();
  saveAsked({ never: false, snoozed: [], answered: [key] });
  click("Enviar");
  await wait(0);
  expect(request).not.toHaveBeenCalled();
  expect(screen.getByRole("alert").textContent).toBe(
    "Este docente já foi avaliado nesta disciplina neste aparelho, talvez em outra aba. Esta resposta não foi enviada.",
  );
  QUESTIONS.forEach(() => click("Voltar uma pergunta"));
  click("Escolher outra disciplina");
  expect(talking(WHICH)).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Teste · Fulano Inventado" }),
  ).toBeNull();
});
it("offers another class after one was told", async () => {
  request.mockResolvedValue(
    Response.json({ code: "CODIGOINVENTADO123" }, { status: 201 }),
  );
  await show(course, [other]);
  click("Claro, vamos lá!");
  click("Teste · Fulano Inventado");
  answer();
  click("Enviar");
  await wait(0);
  click("Contar de outra disciplina");
  expect(talking(WHICH)).toBeTruthy();
  expect(
    screen.queryByRole("button", { name: "Teste · Fulano Inventado" }),
  ).toBeNull();
  expect(loadAsked().answered).toEqual([key]);
});
const failed = "Não foi possível enviar. Tente novamente mais tarde.";
const reason =
  "Muitas respostas desta conexão. Tente de novo em até 10 minutos.";
const kept =
  " As suas respostas ficam guardadas neste aparelho por até 7 dias.";
it.each([
  ["the server fails", 502, JSON.stringify({ error: "x" }), failed],
  ["the limit is reached", 429, JSON.stringify({ error: reason }), reason],
  ["a refusal has no reason", 429, JSON.stringify({}), failed],
  ["a refusal is not JSON", 429, "Too Many Requests", failed],
])(
  "keeps the answers and says why when %s",
  async (_when, status, body, says) => {
    request.mockResolvedValueOnce(new Response(body, { status }));
    await show({ ...course, status: "failed" });
    click("Claro, vamos lá!");
    answer();
    fireEvent.change(screen.getByRole("textbox", { name: "Comentário" }), {
      target: { value: "Gostei das aulas." },
    });
    click("Enviar");
    await wait(0);
    expect(screen.getByRole("alert").textContent).toBe(says + kept);
    expect(screen.getByRole("textbox", { name: "Comentário" })).toHaveProperty(
      "value",
      "Gostei das aulas.",
    );
    expect(loadAsked().answered).toEqual([]);
    request.mockResolvedValueOnce(
      Response.json({ code: "CODIGOINVENTADO123" }, { status: 201 }),
    );
    click("Enviar");
    await wait(0);
    expect(screen.getByText("CODIGOINVENTADO123")).toBeTruthy();
    const [first, second] = request.mock.calls.map(([, init]) => init.body);
    expect(second).toBe(first);
  },
);
it("says that the answer may have been saved, and does not ask for it again", async () => {
  request.mockResolvedValueOnce(
    Response.json({ code: "CODIGOINVENTADO123" }, { status: 202 }),
  );
  await show({ ...course, status: "failed" });
  click("Claro, vamos lá!");
  answer();
  click("Enviar");
  await wait(0);
  expect(
    talking("Sua resposta pode ter sido salva. Não precisa enviar de novo."),
  ).toBeTruthy();
  expect(
    screen.getByText(
      "O serviço que guarda as respostas não confirmou a tempo. Guarde este código: se ela foi salva, é com ele que você pede para apagar, em Privacidade.",
    ),
  ).toBeTruthy();
  expect(screen.getByText("CODIGOINVENTADO123")).toBeTruthy();
  expect(screen.queryByText(/Não foi possível enviar/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Enviar" })).toBeNull();
  expect(loadAsked().answered).toEqual([key]);
});
it("promises only this window when the device keeps nothing", async () => {
  request.mockResolvedValueOnce(new Response(null, { status: 502 }));
  await show();
  click("Claro, vamos lá!");
  const setItem = vi
    .spyOn(Storage.prototype, "setItem")
    .mockImplementation(() => {
      throw new Error("blocked");
    });
  answer();
  click("Enviar");
  await wait(0);
  setItem.mockRestore();
  expect(screen.getByRole("alert").textContent).toBe(
    failed +
      " As suas respostas continuam aqui enquanto esta janela estiver aberta.",
  );
});
it("brings the draft back to the same class only, and never the consent", async () => {
  await show(course, [other]);
  click("Claro, vamos lá!");
  click("Teste · Fulano Inventado");
  answer();
  fireEvent.click(screen.getByRole("checkbox"));
  fireEvent.change(screen.getByRole("textbox", { name: "Comentário" }), {
    target: { value: "Gostei das aulas." },
  });
  cleanup();
  await show(course, [other]);
  click("Claro, vamos lá!");
  click("Outra · Beltrana Inventada");
  expect(dialog().textContent).toContain("1 de 10");
  click("Escolher outra disciplina");
  click("Teste · Fulano Inventado");
  expect(screen.getByRole("textbox", { name: "Comentário" })).toHaveProperty(
    "value",
    "Gostei das aulas.",
  );
  expect(screen.getByRole("checkbox")).toHaveProperty("checked", false);
});
it.each([202, 400, 429, 502])("handles deletion status %i", async (status) => {
  vi.useRealTimers();
  request.mockResolvedValue(new Response(null, { status }));
  render(<DeleteForm />);
  fireEvent.change(screen.getByLabelText(/Código/), {
    target: { value: "CODIGOINVENTADO123" },
  });
  click("Apagar minha resposta");
  if (status === 202)
    expect(
      await screen.findByText(
        "Pedido registrado. A resposta será apagada na próxima rodada semanal.",
      ),
    ).toBeTruthy();
  else expect(await screen.findByRole("alert")).toBeTruthy();
  expect(request.mock.calls[0][0]).toBe("/api/questionnaire/delete");
  expect(request.mock.calls[0][1].method).toBe("POST");
  expect(JSON.parse(request.mock.calls[0][1].body)).toEqual({
    code: "CODIGOINVENTADO123",
    website: "",
  });
});
it("says why a deletion was refused by a limit, and keeps the code", async () => {
  vi.useRealTimers();
  const wait = "Muitos pedidos desta conexão. Tente de novo em até 1 hora.";
  const unknown =
    "Não foi possível registrar o pedido. Tente novamente mais tarde.";
  render(<DeleteForm />);
  const field = screen.getByLabelText(/Código/);
  fireEvent.change(field, { target: { value: "CODIGOINVENTADO123" } });
  for (const [reply, says] of [
    [Response.json({ error: wait }, { status: 429 }), wait],
    [new Response("Too Many Requests", { status: 429 }), unknown],
    [Response.json({ error: wait }, { status: 429 }), wait],
    [new Error("offline"), unknown],
    [Response.json({ error: "x" }, { status: 502 }), unknown],
  ] as const) {
    if (reply instanceof Error) request.mockRejectedValueOnce(reply);
    else request.mockResolvedValueOnce(reply);
    click("Apagar minha resposta");
    expect((await screen.findByRole("alert")).textContent).toBe(says);
    expect(field).toHaveProperty("value", "CODIGOINVENTADO123");
  }
});

it("drops malformed courses in a stored transcript", () => {
  localStorage.setItem(
    "gradear.transcript",
    JSON.stringify({
      taken: [
        null,
        course,
        { ...course, professors: [1] },
        { ...course, status: "withdrawn" },
        { ...course, mention: "invalid" },
      ],
    }),
  );
  const { result } = renderHook(() => useRecord());
  expect(result.current[0].taken).toEqual([course]);
});
it("ends the whole talk with Esc, also in the middle of the questions", async () => {
  await show({ ...course, mention: undefined }, [other]);
  click("Claro, vamos lá!");
  click("Teste · Fulano Inventado");
  escape();
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(loadAsked().snoozed).toEqual([key, otherKey]);
  expect(loadAsked().never).toBe(false);
});
it("ends with Terminar even when there is another class to tell", async () => {
  request.mockResolvedValue(
    Response.json({ code: "CODIGOINVENTADO123" }, { status: 201 }),
  );
  await show(course, [other]);
  click("Claro, vamos lá!");
  click("Teste · Fulano Inventado");
  answer();
  click("Enviar");
  await wait(0);
  click("Terminar");
  expect(screen.queryByRole("dialog")).toBeNull();
  await wait(10_000);
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("hears Esc without the focus, but leaves it to an open window", async () => {
  await show();
  const over = document.body.appendChild(document.createElement("dialog"));
  over.setAttribute("open", "");
  fireEvent.keyDown(document, { key: "Escape" });
  expect(loadAsked().snoozed).toEqual([]);
  over.remove();
  fireEvent.keyDown(document, { key: "Escape" });
  expect(screen.queryByRole("dialog")).toBeNull();
  expect(loadAsked().snoozed).toEqual([key]);
});

describe("when the calendar may speak", () => {
  const offering = readOffering(
    JSON.parse(readFileSync("data/sample/offering.json", "utf8")),
  );
  const term = {
    offering,
    reviews: readReviews([]),
    reviewsPublished: true,
    sample: true,
  };
  /** Answers like the real worker, on the same thread. */
  const spawn = () => {
    const worker = {
      onmessage: null as ((event: { data: unknown }) => void) | null,
      terminate: () => undefined,
      postMessage: (message: PlanRequest) =>
        queueMicrotask(() =>
          worker.onmessage?.({ data: plan(message, travelMinutes) }),
        ),
    };
    return worker as unknown as Worker;
  };
  async function at(panel: string, wanted = "d=FGA0157&") {
    localStorage.setItem(
      "gradear.transcript",
      JSON.stringify({
        passed: [],
        pending: [],
        names: {},
        taken: [course],
      }),
    );
    window.history.replaceState(null, "", `/#${wanted}s=${panel}`);
    render(
      <WorkspaceProvider term={term} spawn={spawn}>
        <p>tela</p>
      </WorkspaceProvider>,
    );
    // The search first, then the pause of the calendar.
    await wait(0);
    await wait();
  }
  it.each(["semana", "pronta", "grades", "comparar"])(
    "speaks with a week on screen (%s)",
    async (panel) => {
      await at(panel);
      expect(talking(HELLO)).toBeTruthy();
    },
  );
  it.each(["inicio", "disciplinas", "caminho", "historico"])(
    "stays quiet while the student is still choosing (%s)",
    async (panel) => {
      await at(panel);
      expect(screen.queryByRole("dialog")).toBeNull();
    },
  );
  it("stays quiet with no week to look at", async () => {
    await at("semana", "");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
  it("stays quiet during the tour", async () => {
    setTour({ step: 0, before: null, lent: "" });
    await at("semana");
    expect(screen.queryByRole("dialog")).toBeNull();
  });
});
