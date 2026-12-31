// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { renderPlanner as render } from "../../../fixtures/render-planner";
import { afterEach, describe, expect, it, vi } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { Planner } from "../../../../src/app/planner/planner";
import { type PlanRequest, plan } from "../../../../src/planner/plan";
import { FIVE_CODES, FIVE_REQUIRED } from "../../../fixtures/five-required";

interface Offered {
  readonly code: string;
  readonly name: string;
  readonly hours: number;
  readonly sections: readonly {
    readonly meetingTimes: string;
    readonly campus: string;
  }[];
}
function course(
  code: string,
  name: string,
  times: readonly string[],
  hours = 60,
): Offered {
  return {
    code,
    name,
    hours,
    sections: times.map((text, i) => {
      const [meetingTimes, campus = "gama"] = text.split("@");
      return {
        id: `0${i + 1}`,
        professors: [],
        meetingTimes,
        campus,
        room: null,
        seats: null,
      };
    }),
  };
}

type Clock = (request: PlanRequest) => () => boolean;
const always: Clock = () => () => true;
/** The clock that ends when the search has found this many options. */
const cutWith =
  (options: number): Clock =>
  (request) => {
    const after = (looks: number) => {
      let asked = 0;
      return () => (asked += 1) > looks;
    };
    const looks = Array.from({ length: 60 }, (_, i) => i).find(
      (n) => plan(request, travelMinutes, after(n)).drops.length === options,
    );
    if (looks === undefined) throw new Error("No such moment");
    return after(looks);
  };

/** The search on the same thread; the clock cuts it like the one of the real worker. */
const spawnWith = (clock?: Clock) => () => {
  const worker = {
    onmessage: null as ((event: { data: unknown }) => void) | null,
    terminate: () => undefined,
    postMessage: (request: PlanRequest) =>
      queueMicrotask(() =>
        worker.onmessage?.({
          data: plan(request, travelMinutes, clock?.(request)),
        }),
      ),
  };
  return worker as unknown as Worker;
};

async function open(courses: readonly Offered[], hash: string, clock?: Clock) {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        sample: true,
        reviews: [],
        offering: {
          schemaVersion: 1,
          university: "unb",
          term: "2027.1",
          collectedAt: "2026-12-21",
          courses,
        },
      }),
    }),
  );
  window.history.replaceState(null, "", `/#${hash}`);
  render(<Planner spawn={spawnWith(clock)} />);
  await screen.findByRole("navigation", { name: "Principal" });
  await act(async () => undefined);
}
const button = (name: string | RegExp) => screen.getByRole("button", { name });
const wantedNow = () =>
  new URLSearchParams(window.location.hash.slice(1)).get("d");
/** Everything on the screen, to look for what must not be said. */
const said = () => screen.getByRole("main").textContent ?? "";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "", "/");
});

describe("five required courses, three of them at the same time", () => {
  const five = `d=${FIVE_CODES.join()}&c=darcy-ribeiro`;

  it("says which ones clash and when, and one touch gives schedules", async () => {
    await open(FIVE_REQUIRED, `${five}&s=grades`);
    expect(
      await screen.findByText(
        "Sintaxe do Portugues Contemporaneo 2, Historia da Lingua Portuguesa e Sintaxe do Portugues Classico batem entre si: seg e qua 16:00–17:50.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByText(
        "Para aparecer grade, 2 obrigatórias precisam virar “Se couber”. Escolha com qual ficar:",
      ),
    ).toBeTruthy();
    expect(
      screen
        .getAllByRole("button", { name: /^Ficar com/ })
        .map((b) => b.textContent),
    ).toEqual([
      "Ficar com Sintaxe do Portugues Classico (11 grades)",
      "Ficar com Historia da Lingua Portuguesa (11 grades)",
      "Ficar com Sintaxe do Portugues Contemporaneo 2 (11 grades)",
    ]);
    fireEvent.click(button(/^Ficar com Historia/));
    expect(await screen.findByText(/^11 grades possíveis/)).toBeTruthy();
    expect(wantedNow()).toBe("PAD0028,LIP0101~,LIP0050,LIP0135,LIP0133~");
    expect(screen.getByRole("list", { name: "Melhores grades" })).toBeTruthy();
    expect(screen.queryByText(/batem entre si/)).toBeNull();
  });

  it("gives the same way out on the guided path, with no dead button", async () => {
    await open(FIVE_REQUIRED, `${five}&s=caminho`);
    const heading = await screen.findByRole("heading", {
      name: "Ainda não dá para montar a grade.",
    });
    expect(screen.getAllByText(/batem entre si/)).toHaveLength(1);
    expect(screen.queryByRole("button", { name: /Começar/ })).toBeNull();
    expect(
      screen.queryByRole("button", { name: /melhores grades/ }),
    ).toBeNull();
    expect(said()).not.toMatch(/0 grades|cinco minutos/);
    expect(button(/Mudar as disciplinas/)).toBeTruthy();

    // A screen reader reads the title as it is when the focus gets there.
    const heard: (string | null)[] = [];
    heading.addEventListener("focus", () => heard.push(heading.textContent));
    fireEvent.click(button(/^Ficar com Sintaxe do Portugues Classico/));
    expect(heard).toEqual(["Sua grade em cinco minutos."]);
    expect(await screen.findByText(/^Há 11 grades sem choque/)).toBeTruthy();
    expect(button(/Começar/)).toHaveProperty("disabled", false);
    // Five on the list, three in the week.
    expect(screen.getByText("3 disciplinas · Sem conflitos")).toBeTruthy();
    // The title is the same element with another text: who reads the screen is still there.
    expect(heading.isConnected).toBe(true);
    expect(document.activeElement).toBe(heading);
    expect(heading.textContent).toBe("Sua grade em cinco minutos.");
  });

  it("claims nothing when the time ends before the answer", async () => {
    await open(FIVE_REQUIRED, `${five}&s=grades`, always);
    expect(
      await screen.findByText(
        "Não deu tempo de achar quais tirar. Passe uma obrigatória para “Se couber” ou tire uma da lista.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Ficar com/ })).toBeNull();
    expect(said()).not.toMatch(/batem|caibam|créditos, o máximo/);
  });
});

describe("other reasons for no schedule", () => {
  const at = (code: string, ...times: string[]) =>
    course(code, `CURSO ${code.slice(-1)}`, times);

  it("lets one of each pair go when two pairs clash apart", async () => {
    await open(
      [
        at("ABC0001", "2M12"),
        at("ABC0002", "2M12"),
        at("ABC0003", "3T23"),
        at("ABC0004", "3T23"),
      ],
      "d=ABC0001,ABC0002,ABC0003,ABC0004&s=grades",
    );
    expect(
      await screen.findByText("Curso 1 e Curso 2 batem: seg 08:00–09:50."),
    ).toBeTruthy();
    expect(
      screen.getByText("Curso 3 e Curso 4 batem: ter 14:00–15:50."),
    ).toBeTruthy();
    expect(screen.getByText(/Escolha com quais ficar:$/)).toBeTruthy();
    fireEvent.click(button("Ficar com Curso 1 e Curso 4 (1 grade)"));
    expect(await screen.findByText("1 grade possível.")).toBeTruthy();
    expect(wantedNow()).toBe("ABC0001,ABC0002~,ABC0003~,ABC0004");
  });

  it("names a course that goes whatever the choice", async () => {
    await open(
      [
        at("ABC0001", "2M12"),
        at("ABC0002", "2M12"),
        // The third clashes with the last two, which go together: it always leaves.
        at("ABC0003", "3M12"),
        at("ABC0004", "3M1"),
        at("ABC0005", "3M2"),
      ],
      "d=ABC0001,ABC0002,ABC0003,ABC0004,ABC0005&s=grades",
    );
    expect(await screen.findByText(/Escolha quais:$/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Ficar com/ })).toBeNull();
    expect(button("Curso 2 e Curso 3 (1 grade)")).toBeTruthy();
    fireEvent.click(button("Curso 1 e Curso 3 (1 grade)"));
    expect(await screen.findByText("1 grade possível.")).toBeTruthy();
    expect(wantedNow()).toBe("ABC0001~,ABC0002,ABC0003~,ABC0004,ABC0005");
  });

  it("names a course with no class at the campus, which always goes", async () => {
    await open(
      [
        at("ABC0001", "2M12"),
        at("ABC0002", "2M12"),
        at("ABC0003", "3M12@darcy-ribeiro"),
      ],
      "d=ABC0001,ABC0002,ABC0003&c=gama&s=grades",
    );
    expect(
      await screen.findByRole("button", {
        name: "Curso 1 e Curso 3 (1 grade)",
      }),
    ).toBeTruthy();
    expect(button("Curso 2 e Curso 3 (1 grade)")).toBeTruthy();
  });

  it("does not look finished when the time ended among the options", async () => {
    const pairs = [
      at("ABC0001", "2M12"),
      at("ABC0002", "2M12"),
      at("ABC0003", "3T23"),
      at("ABC0004", "3T23"),
    ];
    const hash = "d=ABC0001,ABC0002,ABC0003,ABC0004&s=grades";
    const partial = "O tempo acabou antes de olhar todas: pode haver outras.";
    await open(pairs, hash, cutWith(2));
    expect(await screen.findByText(partial)).toBeTruthy();
    // The first one leaves in the two found, so the buttons name who goes.
    const both = [/^Curso 1 e Curso 3 \(/, /^Curso 1 e Curso 4 \(/];
    for (const name of both) expect(button(name)).toBeTruthy();
    expect(said()).not.toMatch(/0 grades/);
    cleanup();
    localStorage.clear();
    await open(pairs, hash);
    expect(await screen.findByText(/Escolha com quais ficar:$/)).toBeTruthy();
    expect(screen.queryByText(partial)).toBeNull();
  });

  it("says it when no pair clashes but the whole set does not fit", async () => {
    const either = ["2M12", "3M12"];
    await open(
      [
        at("ABC0001", ...either),
        at("ABC0002", ...either),
        at("ABC0003", ...either),
      ],
      "d=ABC0001,ABC0002,ABC0003&s=grades",
    );
    expect(
      await screen.findByText(
        "Nenhuma dupla bate sozinha, mas as turmas que entram na busca não deixam pegar todas juntas.",
      ),
    ).toBeTruthy();
    expect(said()).not.toMatch(/ batem/);
    expect(screen.getByText(/^Se uma destas virar “Se couber”/)).toBeTruthy();
    fireEvent.click(button(/^Curso 2 \(\d+ grades\)$/));
    expect(await screen.findByText(/grades possíveis\.$/)).toBeTruthy();
  });

  it("names the courses to let go when keeping would be a long list", async () => {
    const either = ["2M12", "3M12"];
    await open(
      [1, 2, 3, 4, 5].map((n) => at(`ABC000${n}`, ...either)),
      "d=ABC0001,ABC0002,ABC0003,ABC0004,ABC0005&s=grades",
    );
    // Three of the five have to go: ten ways, and the screen shows the first six. The first course
    // leaves in all of them, so the two that stay would not tell it.
    expect(
      await screen.findByText(
        "Para aparecer grade, 3 obrigatórias precisam virar “Se couber”. Escolha quais:",
      ),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("button", {
        name: /^Curso 1, Curso \d e Curso \d \(/,
      }),
    ).toHaveLength(6);
    expect(screen.getByText("Há outras escolhas além destas 6.")).toBeTruthy();
    cleanup();
    localStorage.clear();
    // Two of six: four would stay, so the two that go are shorter to say.
    const three = ["2M12", "3M12", "4M12", "5M12"];
    await open(
      [1, 2, 3, 4, 5, 6].map((n) => at(`ABC000${n}`, ...three)),
      "d=ABC0001,ABC0002,ABC0003,ABC0004,ABC0005,ABC0006&s=grades",
    );
    expect(
      await screen.findByText(
        "Para aparecer grade, 2 obrigatórias precisam virar “Se couber”. Escolha quais:",
      ),
    ).toBeTruthy();
    expect(button(/^Curso 1 e Curso 2 \(/)).toBeTruthy();
  });

  it("blames the credits and not the times when they are too many", async () => {
    await open(
      [1, 2, 3].map((n) =>
        course(`ABC000${n}`, `CURSO ${n}`, [`${n + 1}M12`], 180),
      ),
      "d=ABC0001,ABC0002,ABC0003&s=grades",
    );
    expect(
      await screen.findByText(
        "Juntas, as obrigatórias passam de 32 créditos, o máximo que o Gradear monta por semestre.",
      ),
    ).toBeTruthy();
    expect(said()).not.toMatch(/ batem|choque|dupla/);
    fireEvent.click(button("Curso 1 (1 grade)"));
    expect(await screen.findByText("1 grade possível.")).toBeTruthy();
  });

  it("says that a course with too many credits does not fit even alone", async () => {
    await open(
      [course("ABC0001", "INTERNATO", ["2M12"], 960)],
      "d=ABC0001&s=caminho",
    );
    expect(
      await screen.findByText(
        "Nenhuma disciplina da lista cabe sozinha: o Gradear monta até 32 créditos por semestre. Troque alguma.",
      ),
    ).toBeTruthy();
    expect(said()).not.toMatch(/ batem|choque|Juntas/);
  });

  it("does not blame the credits when they are not too many", async () => {
    // A course of no credits makes no week by itself.
    await open(
      [course("ABC0001", "SEMINARIO", ["2M12"], 0)],
      "d=ABC0001&s=grades",
    );
    expect(
      await screen.findByText(
        "Só com estas disciplinas não sai grade. Troque alguma ou junte outra.",
      ),
    ).toBeTruthy();
    expect(said()).not.toMatch(/até 32|cabe sozinha|passam de/);
  });

  it("tells a trip between campuses from classes at the same time", async () => {
    const both = "d=ABC0001,ABC0002&c=gama.darcy-ribeiro&s=grades";
    await open(
      [at("ABC0001", "2M34"), at("ABC0002", "2T1@darcy-ribeiro")],
      both,
    );
    expect(
      await screen.findByText(
        "Entre Curso 1 e Curso 2 não dá tempo de ir de um campus ao outro.",
      ),
    ).toBeTruthy();
    cleanup();
    localStorage.clear();
    await open(
      [
        at("ABC0001", "2M34"),
        at("ABC0002", "2T1@darcy-ribeiro", "2M4@darcy-ribeiro"),
      ],
      both,
    );
    expect(
      await screen.findByText(
        "Curso 1 e Curso 2 batem: seg 10:55–11:50, ou não dá tempo de ir de um campus ao outro.",
      ),
    ).toBeTruthy();
  });

  it("keeps the way out of a single course as it was", async () => {
    await open(
      [at("ABC0001", "2M12"), at("ABC0002", "2M12")],
      "d=ABC0001,ABC0002&s=grades",
    );
    const box = (
      await screen.findByText(
        "Se uma destas virar “Se couber”, aparecem grades:",
      )
    ).parentElement as HTMLElement;
    fireEvent.click(
      within(box).getByRole("button", { name: "Curso 1 (1 grade)" }),
    );
    expect(await screen.findByText("1 grade possível.")).toBeTruthy();
    expect(wantedNow()).toBe("ABC0001~,ABC0002");
  });

  it("lets the pinned sections go first", async () => {
    await open(
      [at("ABC0001", "2M12", "3M12"), at("ABC0002", "2M12")],
      "d=ABC0001,ABC0002&f=ABC0001-01&s=caminho",
    );
    await screen.findByText("Curso 1 e Curso 2 batem: seg 08:00–09:50.");
    fireEvent.click(button("Soltar as turmas fixadas"));
    expect(await screen.findByText(/^Há 1 grade sem choque/)).toBeTruthy();
    expect(document.activeElement).toBe(
      screen.getByRole("heading", { name: "Sua grade em cinco minutos." }),
    );
  });

  it("does not say that nothing fits when the search was cut", async () => {
    const many = Array.from({ length: 14 }, (_, i) =>
      course(
        `OPT00${i + 10}`,
        `OPTATIVA ${i}`,
        [`${2 + (i % 5)}N${1 + (i % 4)}`],
        15,
      ),
    );
    await open(
      [...many, at("ABC0001", "7M1"), at("ABC0002", "7M1")],
      `d=${many.map(({ code }) => `${code}~`).join()},ABC0001,ABC0002&s=caminho`,
      always,
    );
    const heading = await screen.findByRole("heading", {
      name: "Ainda não dá para montar a grade.",
    });
    expect(heading.parentElement!.textContent).toContain(
      "São combinações demais e nenhuma apareceu a tempo. Fixe uma turma ou tire uma disciplina.",
    );
    expect(screen.queryByRole("button", { name: /Começar/ })).toBeNull();
    expect(said()).not.toMatch(/ batem|dupla|obrigatórias precisam/);
  });
});
