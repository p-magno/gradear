// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Quiz } from "../../../../src/app/planner/quiz";
import { QUESTIONS } from "../../../../src/scoring/profiles";

afterEach(cleanup);

function answerAll(pick: (id: string) => RegExp) {
  for (const question of QUESTIONS) {
    fireEvent.click(screen.getByRole("radio", { name: pick(question.id) }));
    fireEvent.click(
      screen.getByRole("button", { name: /Próxima|Ver resultado/ }),
    );
  }
}

describe("Quiz", () => {
  it("asks one question at a time, with the options as radios", () => {
    render(<Quiz onApply={() => {}} onClose={() => {}} />);
    expect(screen.getByRole("group", { name: QUESTIONS[0].text })).toBeTruthy();
    expect(screen.getAllByRole("radio")).toHaveLength(
      QUESTIONS[0].options.length,
    );
    expect(screen.getByText(`Pergunta 1 de ${QUESTIONS.length}`)).toBeTruthy();
  });
  it("only goes on after an answer", () => {
    render(<Quiz onApply={() => {}} onClose={() => {}} />);
    expect(
      (screen.getByRole("button", { name: "Próxima" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
  it("moves the focus to the new question", () => {
    render(<Quiz onApply={() => {}} onClose={() => {}} />);
    fireEvent.click(screen.getAllByRole("radio")[0]);
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: QUESTIONS[1].text }),
    );
  });
  it("goes back and keeps the answer", () => {
    render(<Quiz onApply={() => {}} onClose={() => {}} />);
    fireEvent.click(screen.getAllByRole("radio")[1]);
    fireEvent.click(screen.getByRole("button", { name: "Próxima" }));
    fireEvent.click(screen.getByRole("button", { name: "Voltar" }));
    expect((screen.getAllByRole("radio")[1] as HTMLInputElement).checked).toBe(
      true,
    );
  });
  it("shows the Profile and applies it on request", () => {
    const onApply = vi.fn();
    render(<Quiz onApply={onApply} onClose={() => {}} />);
    answerAll((id) =>
      id === "days"
        ? /^Sim, quanto menos dias/
        : id === "shift"
          ? /^Tanto faz/
          : /^(Não$|Depende|Um pouco|Se precisar)/,
    );
    expect(
      screen.getByRole("heading", { name: "Caçador de dia livre" }),
    ).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Usar este perfil" }));
    expect(onApply).toHaveBeenCalledOnce();
    const [tiers, shift] = onApply.mock.calls[0];
    expect(tiers.freeDays).toBe("S");
    expect(shift).toBeNull();
  });
  it("starts over from the result", () => {
    render(<Quiz onApply={() => {}} onClose={() => {}} />);
    answerAll(() => /^(Não$|Depende|Um pouco|Se precisar|Tanto faz)/);
    fireEvent.click(screen.getByRole("button", { name: "Refazer" }));
    expect(screen.getByText(`Pergunta 1 de ${QUESTIONS.length}`)).toBeTruthy();
  });
  it("closes", () => {
    const onClose = vi.fn();
    render(<Quiz onApply={() => {}} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalled();
  });
});
