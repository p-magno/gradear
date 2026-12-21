// @vitest-environment jsdom
import {
  cleanup,
  renderHook,
  render,
  screen,
  fireEvent,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, it, expect, vi } from "vitest";
import { useRecord } from "../../../../src/app/planner/use-transcript";
import { Invite } from "../../../../src/app/questionnaire/invite";
import { DeleteForm } from "../../../../src/app/questionnaire/delete-form";
import {
  currentTerm,
  type Taken,
} from "../../../../src/questionnaire/eligible";
import {
  QUESTIONS,
  COMMENT_HINT,
} from "../../../../src/questionnaire/questions";
import { loadAsked } from "../../../../src/questionnaire/state";

const course: Taken = {
  code: "TST0001",
  name: "Teste",
  term: currentTerm(new Date()),
  status: "approved",
  professors: ["Fulano Inventado"],
  mention: "MS",
};
const key = "TST0001|FULANO INVENTADO";
const request = vi.fn();
beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE", "1");
  vi.stubGlobal("fetch", request);
  HTMLDialogElement.prototype.showModal ??= function () {
    this.open = true;
  };
});
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  request.mockReset();
});
function show(item = course) {
  render(
    <Invite
      taken={[item, { ...course, code: "TST0002", name: "Popular" }]}
      reviewCount={(code) => (code === "TST0002" ? 3 : 0)}
      termEnd={() => new Date(0)}
    />,
  );
}
function click(name: string) {
  fireEvent.click(screen.getByRole("button", { name }));
}
it("hides the invitation by default", () => {
  vi.stubEnv("NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE", undefined);
  show();
  expect(screen.queryByText("Responder")).toBeNull();
});
it("snoozes only the displayed pairs", () => {
  show();
  expect(screen.getByText(/Fulano Inventado/)).toBeTruthy();
  expect(screen.queryByText(/Popular/)).toBeNull();
  click("Agora não");
  expect(loadAsked().snoozed).toEqual([key]);
  expect(screen.queryByRole("dialog")).toBeNull();
});
it("remembers a permanent dismissal", () => {
  show();
  click("Não perguntar de novo");
  expect(loadAsked().never).toBe(true);
});
it("omits consent for enrolled courses", () => {
  show({ ...course, status: "enrolled" });
  click("Responder");
  expect(screen.queryByRole("checkbox")).toBeNull();
});
function answer() {
  for (const { label, options } of QUESTIONS) {
    const group = screen.getByRole("group", { name: label });
    fireEvent.click(
      within(group).getByRole("radio", { name: options[0].label }),
    );
  }
}
it.each([false, true])(
  "sends only consented fields (result %s)",
  async (consent) => {
    request.mockResolvedValue(
      Response.json({ code: "CODIGOINVENTADO123" }, { status: 201 }),
    );
    show();
    click("Responder");
    expect(screen.getByText(COMMENT_HINT)).toBeTruthy();
    expect(
      screen.getByText(
        "Vai para o Gradear: professor, disciplina, período, as suas respostas e o comentário. Não vai: nome, matrícula, IP nem o histórico. O comentário é reescrito e revisado antes de aparecer.",
      ),
    ).toBeTruthy();
    const trap = document.querySelector('input[name="website"]');
    expect(trap).toMatchObject({ tabIndex: -1, autocomplete: "off" });
    expect(trap?.getAttribute("aria-hidden")).toBe("true");
    answer();
    const box = screen.getByRole("checkbox", {
      name: "Enviar também o meu resultado nesta disciplina: professor, disciplina, período, situação (aprovado ou reprovado) e menção. Nunca o meu nome nem a minha matrícula. Serve para uma taxa de aprovação provisória.",
    });
    expect(box).toHaveProperty("checked", false);
    if (consent) fireEvent.click(box);
    click("Enviar");
    expect(await screen.findByText("CODIGOINVENTADO123")).toBeTruthy();
    expect(
      screen.getByText(
        "Guarde este código. Com ele você pede para apagar esta resposta em Privacidade.",
      ),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: /Copiar/ })).toBeTruthy();
    click("Copiar código");
    expect(await screen.findByText(/copiar manualmente/)).toBeTruthy();
    click("Concluir");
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
it("keeps answers available after a failed submission", async () => {
  request.mockResolvedValue(new Response(null, { status: 502 }));
  show({ ...course, status: "failed" });
  click("Responder");
  answer();
  click("Enviar");
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(loadAsked().answered).toEqual([]);
});
it.each([202, 400, 429, 502])("handles deletion status %i", async (status) => {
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
it("returns to the list on escape and snoozes on a second escape", () => {
  show({ ...course, mention: undefined });
  click("Responder");
  expect(screen.queryByRole("checkbox")).toBeNull();
  const dialog = screen.getByRole("dialog");
  fireEvent(dialog, new Event("cancel", { cancelable: true }));
  expect(screen.getByText("Responder")).toBeTruthy();
  fireEvent(dialog, new Event("cancel", { cancelable: true }));
  expect(loadAsked().snoozed).toEqual([key]);
});
