// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { NotATranscriptError } from "../../../../src/adapters/unb/transcript";
import {
  TranscriptPanel,
  recordOf,
} from "../../../../src/app/planner/transcript-panel";
import { NO_RECORD } from "../../../../src/app/planner/use-transcript";
import type { Transcript } from "../../../../src/transcript/types";

afterEach(cleanup);

const transcript: Transcript = {
  courses: [
    {
      code: "TST0001",
      name: "A",
      hours: 60,
      term: "2031.1",
      status: "approved",
      completed: true,
    },
    {
      code: "TST0002",
      name: "B",
      hours: 60,
      term: "2031.1",
      status: "failed",
      completed: false,
    },
  ],
  pending: [
    { code: "TST0002", name: "B", hours: 60, enrolled: false },
    { code: "TST0003", name: "C", hours: 60, enrolled: true },
    { code: "TST0004", name: "D", hours: 60, enrolled: false },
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
  const input = screen.getByLabelText(/Escolher o PDF/);
  fireEvent.change(input, { target: { files: [new File(["%PDF"], "h.pdf")] } });
}

describe("recordOf", () => {
  it("keeps only the codes: passed, and pending not being taken", () => {
    expect(recordOf(transcript)).toEqual({
      passed: ["TST0001"],
      pending: ["TST0002", "TST0004"],
    });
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
      /não parece um histórico.*Digite abaixo/,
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
  it("lets the student correct the passed courses by hand", () => {
    const onRecord = vi.fn();
    render(
      <TranscriptPanel
        record={{ passed: ["TST0001"], pending: [] }}
        courses={courses}
        wanted={[]}
        onRecord={onRecord}
        onAdd={vi.fn()}
      />,
    );
    fireEvent.change(screen.getByLabelText("Código da disciplina cursada"), {
      target: { value: " tst0009 " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Já cursei" }));
    expect(onRecord).toHaveBeenLastCalledWith({
      passed: ["TST0001", "TST0009"],
      pending: [],
    });
    fireEvent.click(
      screen.getByRole("button", { name: "Tirar TST0001 das cursadas" }),
    );
    expect(onRecord).toHaveBeenLastCalledWith({ passed: [], pending: [] });
    fireEvent.click(screen.getByRole("button", { name: /Apagar o histórico/ }));
    expect(onRecord).toHaveBeenLastCalledWith(NO_RECORD);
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
        equivalences: [{ fulfilled: "TST0004", by: "TST0099" }],
      }),
    ).toEqual({ passed: ["TST0001", "TST0004"], pending: ["TST0002"] });
  });
});
