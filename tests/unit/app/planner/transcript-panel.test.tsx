// @vitest-environment jsdom
import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NotATranscriptError } from "../../../../src/adapters/unb/transcript";
import {
  TranscriptPanel,
  recordOf,
} from "../../../../src/app/planner/transcript-panel";
import { NO_RECORD } from "../../../../src/app/planner/use-transcript";
import { loadDraft, saveDraft } from "../../../../src/questionnaire/draft";
import type { Transcript } from "../../../../src/transcript/types";

afterEach(cleanup);

const transcript: Transcript = {
  courses: [
    {
      code: "TST0001",
      name: "CÁLCULO 1",
      hours: 60,
      term: "2031.1",
      status: "approved",
      completed: true,
    },
    {
      code: "TST0002",
      name: "FÍSICA 1",
      hours: 60,
      term: "2031.1",
      status: "failed",
      completed: false,
    },
  ],
  pending: [
    { code: "TST0002", name: "FÍSICA 1", hours: 60, enrolled: false },
    { code: "TST0003", name: "C", hours: 60, enrolled: true },
    { code: "TST0004", name: "ÁLGEBRA LINEAR", hours: 60, enrolled: false },
  ],
  equivalences: [],
  warnings: [],
};
const courses = ["TST0002", "TST0004"].map((code) => ({
  code,
  name: code,
  credits: 4,
  sections: [],
}));

function show(read: (file: Blob) => Promise<Transcript>, onRecord = vi.fn()) {
  render(
    <TranscriptPanel
      record={NO_RECORD}
      courses={courses}
      wanted={[]}
      onRecord={onRecord}
      onAdd={vi.fn()}
      read={read}
    />,
  );
  return onRecord;
}
function upload() {
  const input = screen.getByLabelText(/Abrir PDF/);
  fireEvent.change(input, { target: { files: [new File(["%PDF"], "h.pdf")] } });
}

describe("recordOf", () => {
  it("keeps only eligible statuses with professors and preserves the mention", () => {
    const course = {
      ...transcript.courses[0],
      professors: ["FULANO INVENTADO"],
      mention: "MS",
    };
    expect(
      recordOf({
        ...transcript,
        courses: [
          course,
          transcript.courses[1],
          { ...course, status: "withdrawn" },
        ],
      }).taken,
    ).toEqual([
      {
        code: "TST0001",
        name: "CÁLCULO 1",
        status: "approved",
        term: "2031.1",
        professors: course.professors,
        mention: "MS",
      },
    ]);
  });
  it("keeps the codes passed, the ones pending and not being taken, and their names", () => {
    expect(recordOf(transcript)).toEqual({
      passed: ["TST0001"],
      direct: ["TST0001"],
      pending: ["TST0002", "TST0004"],
      names: {
        TST0001: "Cálculo 1",
        TST0002: "Física 1",
        TST0004: "Álgebra Linear",
      },
    });
  });
});

describe("recordOf and the curriculum", () => {
  it("keeps the code of the curriculum the transcript names, and only the code", () => {
    expect(
      recordOf({ ...transcript, curriculum: "6360/2 - 2019.1" }),
    ).toMatchObject({ curriculum: "6360/2" });
  });
  it("keeps nothing when the transcript names none, or names it in a way nobody can read", () => {
    expect(recordOf(transcript)).not.toHaveProperty("curriculum");
    expect(
      recordOf({ ...transcript, curriculum: "antigo" }),
    ).not.toHaveProperty("curriculum");
  });
});

describe("TranscriptPanel", () => {
  it("saves what the transcript says", async () => {
    const onRecord = show(async () => transcript);
    upload();
    await vi.waitFor(() =>
      expect(onRecord).toHaveBeenCalledWith(recordOf(transcript)),
    );
  });
  it("offers to type the courses when the file is not a transcript", async () => {
    show(async () => {
      throw new NotATranscriptError("no heading");
    });
    upload();
    expect((await screen.findByRole("alert")).textContent).toMatch(
      /não parece um histórico.*Marque abaixo/,
    );
  });
  it("offers to add the pending courses that have a section", () => {
    const onAdd = vi.fn();
    render(
      <TranscriptPanel
        record={recordOf(transcript)}
        courses={courses}
        wanted={["TST0004"]}
        onRecord={vi.fn()}
        onAdd={onAdd}
      />,
    );
    expect(
      screen.getByText(
        /1 disciplina cursada e 2 obrigatórias pendentes, 1 com turma/,
      ),
    ).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: /Adicionar 1 pendente/ }),
    );
    expect(onAdd).toHaveBeenCalledWith(["TST0002"]);
  });
  it("shows the passed courses by name, and by code only when no name is known", () => {
    render(
      <TranscriptPanel
        record={{
          passed: ["TST0001", "TST0002", "TST0009"],
          pending: [],
          names: { TST0001: "Cálculo 1" },
        }}
        courses={[{ ...courses[0], name: "Física 1" }]}
        wanted={[]}
        onRecord={vi.fn()}
        onAdd={vi.fn()}
      />,
    );
    const list = screen.getByRole("list", { name: "Disciplinas cursadas" });
    expect(
      within(list)
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Desfazer Cálculo 1", "Desfazer Física 1", "Desfazer TST0009"]);
    expect(within(list).getByText("TST0001")).toBeTruthy();
    expect(screen.getByText(/só com o código/)).toBeTruthy();
  });
  it("lists what is left with a section, and marks one as passed", () => {
    const onRecord = vi.fn();
    render(
      <TranscriptPanel
        record={{ passed: [], pending: ["TST0004"], names: {} }}
        courses={[{ ...courses[1], name: "Álgebra Linear" }]}
        wanted={[]}
        term="2027.1"
        onRecord={onRecord}
        onAdd={vi.fn()}
      />,
    );
    expect(screen.getByText("Com turma em 2027.1 · 1")).toBeTruthy();
    fireEvent.click(
      screen.getByRole("button", { name: "Já cursei Álgebra Linear" }),
    );
    expect(onRecord).toHaveBeenLastCalledWith(
      expect.objectContaining({ passed: ["TST0004"], direct: ["TST0004"] }),
    );
  });
  it("keeps every button at the size of a finger", () => {
    render(
      <TranscriptPanel
        record={{ passed: ["TST0001"], pending: ["TST0004"], names: {} }}
        courses={[{ ...courses[1], name: "Álgebra Linear" }]}
        wanted={[]}
        onRecord={vi.fn()}
        onAdd={vi.fn()}
      />,
    );
    for (const button of screen.getAllByRole("button")) {
      expect(button.className).not.toContain("md:min-h-9");
    }
  });
  it("tells apart two courses left with the same name", () => {
    render(
      <TranscriptPanel
        record={{ passed: [], pending: ["TST0002", "TST0004"], names: {} }}
        courses={courses.map((c) => ({ ...c, name: "Física 1" }))}
        wanted={[]}
        onRecord={vi.fn()}
        onAdd={vi.fn()}
      />,
    );
    expect(
      screen.getByRole("button", { name: "Já cursei Física 1 (TST0002)" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Já cursei Física 1 (TST0004)" }),
    ).toBeTruthy();
  });
  it("finds a passed course by name, without accents", () => {
    const onRecord = vi.fn();
    render(
      <TranscriptPanel
        record={{
          passed: ["TST0001"],
          pending: ["TST0004"],
          names: { TST0001: "Cálculo 1", TST0004: "Álgebra Linear" },
        }}
        courses={[{ ...courses[0], name: "Física 1" }]}
        wanted={[]}
        onRecord={onRecord}
        onAdd={vi.fn()}
      />,
    );
    const search = screen.getByLabelText("Busque a disciplina que já cursou");
    fireEvent.change(search, { target: { value: "algebra" } });
    fireEvent.click(screen.getByRole("button", { name: /Álgebra Linear/ }));
    expect(onRecord).toHaveBeenLastCalledWith(
      // Still pending in the record: taking it off the passed ones must bring it back.
      expect.objectContaining({
        passed: ["TST0001", "TST0004"],
        pending: ["TST0004"],
      }),
    );
    fireEvent.change(search, { target: { value: "calculo" } });
    expect(screen.getByText("Essa já está na lista.")).toBeTruthy();
  });
  it("counts as pending only what is not among the passed ones", () => {
    render(
      <TranscriptPanel
        record={{
          passed: ["TST0004"],
          pending: ["TST0002", "TST0004"],
          names: {},
        }}
        courses={courses}
        wanted={[]}
        onRecord={vi.fn()}
        onAdd={vi.fn()}
      />,
    );
    expect(
      screen.getByText(/1 disciplina cursada e 1 obrigatória pendente, 1 com/),
    ).toBeTruthy();
  });
  it("tells apart two passed courses with the same name", () => {
    render(
      <TranscriptPanel
        record={{
          passed: ["TST0011", "TST0012"],
          pending: [],
          names: { TST0011: "Física 1", TST0012: "Física 1" },
        }}
        courses={[]}
        wanted={[]}
        onRecord={vi.fn()}
        onAdd={vi.fn()}
      />,
    );
    const list = screen.getByRole("list", { name: "Disciplinas cursadas" });
    expect(
      within(list)
        .getAllByRole("button")
        .map((b) => b.getAttribute("aria-label")),
    ).toEqual(["Desfazer Física 1 (TST0011)", "Desfazer Física 1 (TST0012)"]);
  });
  it("accepts the code of a course it does not know", () => {
    const onRecord = vi.fn();
    render(
      <TranscriptPanel
        record={{ passed: ["TST0001"], pending: [], names: {} }}
        courses={courses}
        wanted={[]}
        onRecord={onRecord}
        onAdd={vi.fn()}
      />,
    );
    const search = screen.getByLabelText("Busque a disciplina que já cursou");
    fireEvent.change(search, { target: { value: "quimica" } });
    expect(screen.getByText(/digite o código/)).toBeTruthy();
    fireEvent.change(search, { target: { value: " tst0009 " } });
    fireEvent.click(
      screen.getByRole("button", { name: "Adicionar TST0009 às cursadas" }),
    );
    expect(onRecord).toHaveBeenLastCalledWith({
      passed: ["TST0001", "TST0009"],
      direct: ["TST0009"],
      pending: [],
      names: {},
    });
    fireEvent.click(screen.getByRole("button", { name: "Desfazer TST0001" }));
    expect(onRecord).toHaveBeenLastCalledWith({
      passed: [],
      direct: [],
      pending: [],
      names: {},
    });
    saveDraft({
      course: "TST0001",
      professor: "ANA INVENTADA",
      term: "2026.2",
      answers: {},
      comment: "Aulas inventadas.",
    });
    expect(loadDraft()).not.toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Apagar o histórico/ }));
    expect(onRecord).toHaveBeenLastCalledWith(NO_RECORD);
    expect(loadDraft()).toBeNull();
  });

  it("ignores an older reading that ends after a newer one", async () => {
    const answers: ((t: Transcript) => void)[] = [];
    const onRecord = show(
      () => new Promise<Transcript>((resolve) => answers.push(resolve)),
    );
    upload();
    upload();
    answers[1]({ ...transcript, courses: [] });
    answers[0](transcript);
    await vi.waitFor(() => expect(onRecord).toHaveBeenCalledTimes(1));
    expect(onRecord.mock.calls[0][0].passed).toEqual([]);
  });
});

describe("recordOf, with equivalences", () => {
  it("counts a course fulfilled by another as passed, and not as pending", () => {
    expect(
      recordOf({
        ...transcript,
        equivalences: [
          { fulfilled: "TST0004", by: "TST0099" },
          { fulfilled: "TST0005", name: "ESTATÍSTICA", by: "TST0098" },
        ],
      }),
    ).toEqual({
      passed: ["TST0001", "TST0004", "TST0005"],
      direct: ["TST0001"],
      pending: ["TST0002"],
      names: {
        TST0001: "Cálculo 1",
        TST0002: "Física 1",
        TST0004: "Álgebra Linear",
        TST0005: "Estatística",
      },
    });
  });
});

describe("undoing a course that was taken", () => {
  it("takes it off the direct ones too", () => {
    const onRecord = vi.fn();
    render(
      <TranscriptPanel
        record={{
          passed: ["TST0001"],
          direct: ["TST0001"],
          pending: [],
          names: {},
        }}
        courses={courses}
        wanted={[]}
        onRecord={onRecord}
        onAdd={vi.fn()}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /^Desfazer/ }));
    expect(onRecord).toHaveBeenLastCalledWith(
      expect.objectContaining({ passed: [], direct: [] }),
    );
  });
});
