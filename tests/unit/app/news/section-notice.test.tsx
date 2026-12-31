// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  screen,
  within,
} from "@testing-library/react";
import { renderPlanner as render } from "../../../fixtures/render-planner";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { Planner } from "../../../../src/app/planner/planner";
import { setTour } from "../../../../src/app/tour/state";
import { type Listed, rawList, rawTerm } from "../../../fixtures/class-list";
import { spawn } from "../entry/world";

type Courses = Readonly<Record<string, Listed>>;
const KEY = "gradear.seen";
const LATER = "2027-01-18";

const CALCULUS = { name: "CÁLCULO 1", sections: { "01": "24M12" } };
const PHYSICS = { name: "FÍSICA 1", sections: { "01": "35M12" } };
const BOTH: Courses = { MAT0025: CALCULUS, IFD0171: PHYSICS };

/** The mandatory courses of a degree made up for the test. */
const curriculum = (...courses: (string | [string, string])[]) => ({
  sample: false,
  curricula: [
    {
      degree: "ENGENHARIA DE TESTES",
      code: "9999/1",
      confidence: "official",
      courses: courses
        .map((course) => {
          const [code, name] = [course].flat();
          return { code, name: name ?? `NOME ${code}` };
        })
        .map((course) => ({
          ...course,
          hours: 60,
          suggestedTerm: 1,
          mandatory: true,
          unit: "FCTE",
          prerequisites: [],
          equivalents: [],
        })),
    },
  ],
});

interface Visit {
  readonly at?: string;
  readonly term?: string;
  readonly hash?: string;
  readonly missing?: Parameters<typeof rawTerm>[1];
  readonly degree?: ReturnType<typeof curriculum>;
}

/** Opens the site with this public file, as a new visit on the same device. */
async function visit(
  courses: Courses,
  { at, term, hash, missing, degree }: Visit = {},
) {
  cleanup();
  const file = rawTerm(rawList(courses, at, term), missing);
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => ({
      ok: url.includes("term") || !!degree,
      status: 200,
      json: async () => (url.includes("term") ? file : degree),
    })),
  );
  if (hash !== undefined) window.history.replaceState(null, "", hash);
  render(<Planner spawn={spawn} />);
  await screen.findByRole("navigation", { name: "Principal" });
  await act(async () => undefined);
}

const notice = () =>
  screen.queryByRole("region", { name: "O que mudou nas turmas" });
const touch = (name: string | RegExp) =>
  fireEvent.click(
    within(notice() as HTMLElement).getByRole("button", { name }),
  );

beforeAll(() => {
  HTMLDialogElement.prototype.showModal ??= () => undefined;
  HTMLDialogElement.prototype.close ??= () => undefined;
});
afterEach(() => {
  cleanup();
  setTour(null);
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

const LIST = "/#d=MAT0025,IFD0171&c=gama&s=disciplinas";
const CHOSEN = "/#d=MAT0025,IFD0171&c=gama&s=pronta&a=MAT0025-01.IFD0171-01";
const MORE: Courses = {
  ...BOTH,
  MAT0025: { ...CALCULUS, sections: { "01": "24M12", "02": "24T23" } },
};

describe("the notice of what changed in the sections", () => {
  it("says nothing on the first visit, nor when nothing changed", async () => {
    await visit(BOTH, { hash: LIST });
    expect(notice()).toBeNull();
    await visit(BOTH, { at: LATER });
    expect(notice()).toBeNull();
  });

  it("says which section opened, when it meets and the day of the list", async () => {
    await visit(BOTH, { hash: LIST });
    await visit(MORE, { at: LATER });
    const text = notice()?.textContent;
    expect(text).toContain("Abriu turma");
    expect(text).toContain("Cálculo 1turma 02 · seg e qua 14:00–15:50 · Gama");
    expect(text).toContain(
      "Lista do SIGAA lida em 18/01/2027 ou depois. Não é em tempo real: confira no SIGAA antes de decidir.",
    );
    expect(text).not.toContain("Mudou na sua grade");
  });

  it("comes back until it is read, and not after", async () => {
    await visit(BOTH, { hash: LIST });
    await visit(MORE, { at: LATER });
    await visit(MORE, { at: LATER });
    expect(notice()).not.toBeNull();
    touch("Entendi");
    expect(notice()).toBeNull();
    expect(document.activeElement?.id).toBe("panel-title");
    await visit(MORE, { at: LATER });
    expect(notice()).toBeNull();
  });

  it("puts first what broke the chosen schedule", async () => {
    await visit(BOTH, { hash: CHOSEN });
    await visit(
      {
        MAT0025: { ...CALCULUS, sections: { "02": "24T23" } },
        IFD0171: { ...PHYSICS, sections: { "01": "35T45" } },
      },
      { at: LATER },
    );
    const [changed, opened] = within(notice() as HTMLElement).getAllByRole(
      "heading",
      { level: 2 },
    );
    expect(changed.textContent).toBe("Mudou na sua grade");
    expect(opened.textContent).toBe("Abriu turma");
    expect(notice()?.textContent).toContain(
      "Cálculo 1, turma 01Era seg e qua 08:00–09:50. Não está mais na lista.",
    );
    expect(notice()?.textContent).toContain(
      "Física 1, turma 01Era ter e qui 08:00–09:50. Agora é ter e qui 16:00–17:50.",
    );
  });

  it("follows the kept, the favourite and the pinned ones too", async () => {
    localStorage.setItem(
      "gradear.kept",
      JSON.stringify({ term: "2027.1", weeks: ["FGA0001-01+FGA0002-01"] }),
    );
    const saved = Object.fromEntries(
      ["FGA0001", "FGA0002", "FGA0003", "FGA0004", "FGA0009"].map((code) => [
        code,
        { sections: { "01": "24M12" } },
      ]),
    );
    await visit(saved, {
      hash: "/#d=FGA0009&f=FGA0003-01&g=FGA0004-01&s=disciplinas",
    });
    await visit({ FGA0009: saved.FGA0009 }, { at: LATER });
    expect(
      notice()?.textContent?.match(/Não está mais na lista/g),
    ).toHaveLength(4);
  });

  it("says that a section lost its time, and that a course may have a new code", async () => {
    await visit(BOTH, { hash: CHOSEN });
    await visit(
      {
        MAT0099: CALCULUS,
        IFD0171: { ...PHYSICS, sections: { "01": "" } },
      },
      { at: LATER },
    );
    expect(notice()?.textContent).toContain(
      "O código parece ter mudado para MAT0099. A turma e o horário são os mesmos.",
    );
    expect(notice()?.textContent).toContain(
      "Era ter e qui 08:00–09:50. Continua na lista, mas sem o horário ou a carga horária, e não entra nas grades.",
    );
    expect(notice()?.textContent).not.toContain("Abriu turma");
  });

  it("builds the schedules again in one touch, without the section that left", async () => {
    await visit(BOTH, { hash: `${CHOSEN}&f=MAT0025-01,IFD0171-01` });
    await visit(
      { ...BOTH, MAT0025: { ...CALCULUS, sections: { "02": "24T23" } } },
      { at: LATER },
    );
    touch("Refazer as grades");
    expect(notice()).toBeNull();
    expect(window.location.hash).toBe(
      "#d=MAT0025,IFD0171&f=IFD0171-01&c=gama&s=grades",
    );
    expect(
      await screen.findByRole("heading", { name: "Melhores grades" }),
    ).toBeTruthy();
    expect(await screen.findByText(/^1 grade possível/)).toBeTruthy();
  });

  it("keeps the chosen schedule when it only gained options", async () => {
    await visit(BOTH, { hash: CHOSEN });
    await visit(MORE, { at: LATER });
    touch("Refazer as grades");
    expect(window.location.hash).toBe(
      "#d=MAT0025,IFD0171&c=gama&s=grades&a=MAT0025-01.IFD0171-01",
    );
  });

  it("keeps the pin of a section that only changed its time", async () => {
    await visit(BOTH, { hash: `${CHOSEN}&f=IFD0171-01` });
    await visit(
      { ...BOTH, IFD0171: { ...PHYSICS, sections: { "01": "35T45" } } },
      { at: LATER },
    );
    touch("Refazer as grades");
    expect(window.location.hash).toBe(
      "#d=MAT0025,IFD0171&f=IFD0171-01&c=gama&s=grades&a=MAT0025-01.IFD0171-01",
    );
  });

  it("shows three sections and four courses, and the rest under a touch", async () => {
    const codes = ["FGA0001", "FGA0002", "FGA0003", "FGA0004", "FGA0005"];
    const all = (sections: Listed["sections"]) =>
      Object.fromEntries(codes.map((code) => [code, { sections }]));
    await visit(all({ "01": "24M12" }), {
      hash: `/#d=${codes}&c=gama&s=disciplinas`,
    });
    await visit(
      all({
        "01": "24M12",
        "02": "24M34",
        "03": "24T23",
        "04": "24T45",
        "05": "24N12",
      }),
      { at: LATER },
    );
    const more = screen.getByText("Mais 1 disciplina").closest("details");
    expect(more?.open).toBe(false);
    expect(more?.textContent).toContain("Nome Fga0005");
    expect(screen.getAllByText("e mais 1 turma")).toHaveLength(5);
  });

  it("says that a new section is full, or that it was there without a time", async () => {
    await visit(
      { ...BOTH, IFD0171: { ...PHYSICS, sections: { "01": "" } } },
      { hash: LIST },
    );
    const full = {
      meetingTimes: "24T23",
      seats: { offered: 40, taken: 40, at: "2027-03-05" },
    };
    await visit(
      {
        MAT0025: { ...CALCULUS, sections: { "01": "24M12", "02": full } },
        IFD0171: PHYSICS,
      },
      { at: "2027-03-05" },
    );
    expect(notice()?.textContent).toContain("14:00–15:50 · Gama · lotada");
    expect(notice()?.textContent).toContain(
      "08:00–09:50 · Gama · já existia e agora entra nas grades",
    );
  });
});

describe("the title of what opened", () => {
  const seen = () => JSON.parse(localStorage.getItem(KEY) ?? "null");
  const heading = () =>
    within(notice() as HTMLElement).getByRole("heading", {
      name: /^abriu turma/i,
    });
  const title = () => heading().innerHTML;
  /** One text for who sees it, another for who hears it. */
  const CHEERS =
    '<span aria-hidden="true">ABRIU TURMA!</span><span class="sr-only">Abriu turma!</span>';
  const PLAIN = "Abriu turma";
  /** Another address in the same visit. */
  const goTo = (hash: string) =>
    act(() => {
      window.history.replaceState(null, "", hash);
      window.dispatchEvent(new HashChangeEvent("hashchange"));
    });
  /** A section of the chosen schedule changes its time too. */
  const MIXED: Courses = {
    ...MORE,
    IFD0171: { ...PHYSICS, sections: { "01": "35T45" } },
  };
  const LATEST: Courses = {
    ...MORE,
    MAT0025: {
      ...CALCULUS,
      sections: { ...MORE.MAT0025.sections, "03": "6N12" },
    },
  };

  it("celebrates on the first visit that tells it, and only then", async () => {
    await visit(BOTH, { hash: LIST });
    await visit(MORE, { at: LATER });
    expect(title()).toBe(CHEERS);
    expect(heading().className).toContain("motion-safe:animate-[arrive_");
    await visit(MORE, { at: LATER });
    expect(title()).toBe(PLAIN);
    expect(heading().className).not.toContain("animate");
    await visit(MORE, { at: "2027-01-25" });
    expect(title()).toBe(PLAIN);
  });

  it("keeps celebrating while the visit goes on, on any screen", async () => {
    await visit(BOTH, { hash: LIST });
    await visit(MORE, { at: LATER });
    goTo(LIST.replace("disciplinas", "grades"));
    expect(title()).toBe(CHEERS);
  });

  it("does not celebrate beside what broke the schedule, nor when only the new section is left", async () => {
    await visit(BOTH, { hash: CHOSEN });
    await visit(MIXED, { at: LATER });
    expect(notice()?.textContent).toContain("Mudou na sua grade");
    expect(title()).toBe(PLAIN);
    await visit(MORE, { at: LATER });
    expect(notice()?.textContent).not.toContain("Mudou na sua grade");
    expect(title()).toBe(PLAIN);
  });

  it("does not start to celebrate when what broke the schedule leaves in the same visit", async () => {
    await visit(BOTH, { hash: CHOSEN });
    await visit(MIXED, { at: LATER });
    goTo(LIST);
    expect(notice()?.textContent).not.toContain("Mudou na sua grade");
    expect(title()).toBe(PLAIN);
  });

  it("celebrates a section that opened later, read or not what came before", async () => {
    await visit(BOTH, { hash: LIST });
    await visit(MORE, { at: LATER });
    await visit(LATEST, { at: "2027-01-25" });
    expect(notice()?.textContent).toContain("turma 02");
    expect(notice()?.textContent).toContain("turma 03");
    expect(title()).toBe(CHEERS);
    touch("Entendi");
    await visit(
      {
        ...LATEST,
        IFD0171: { ...PHYSICS, sections: { "01": "35M12", "02": "6M12" } },
      },
      { at: "2027-02-01" },
    );
    expect(title()).toBe(CHEERS);
  });

  it("starts from a list kept before the mark existed, or with an odd mark", async () => {
    for (const odd of [undefined, null, "02", 4, {}, [2]]) {
      await visit(BOTH, { hash: LIST });
      const old = seen();
      old.courses.MAT0025.shown = odd;
      localStorage.setItem(KEY, JSON.stringify(old));
      await visit(MORE, { at: LATER });
      expect(title()).toBe(CHEERS);
      expect(seen().courses.MAT0025).toMatchObject({
        at: "2026-12-19",
        sections: { "01": "3.0.3.0.0.0" },
        shown: ["02"],
      });
      localStorage.clear();
    }
  });

  it("still tells it when the storage closes in the middle of the visit", async () => {
    await visit(BOTH, { hash: LIST });
    const read = Storage.prototype.getItem;
    let open = true;
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(function (
      this: Storage,
      key: string,
    ) {
      if (!open) throw new Error("closed");
      // The list is read once, and nothing else after it.
      open = key !== KEY;
      return read.call(this, key);
    });
    for (const method of ["setItem", "removeItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error("closed");
      });
    }
    await visit(MORE, { at: LATER });
    expect(title()).toBe(CHEERS);
    touch("Entendi");
    expect(notice()).toBeNull();
  });

  it("does not lose the list for want of room for the mark", async () => {
    // Nothing else changes in the list: only the mark asks for room.
    await visit(
      { MAT0025: CALCULUS },
      { hash: "/#d=MAT0025&c=gama&s=disciplinas" },
    );
    const kept = localStorage.getItem(KEY);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    await visit({ MAT0025: MORE.MAT0025 }, { at: LATER });
    expect(title()).toBe(CHEERS);
    expect(localStorage.getItem(KEY)).toBe(kept);
  });

  it("leaves with the transcript, and does not come back in the same visit", async () => {
    localStorage.setItem(
      "gradear.transcript",
      JSON.stringify({ passed: ["FGA0009"], pending: [], names: {} }),
    );
    await visit(BOTH, { hash: "/#d=MAT0025&c=gama&s=historico" });
    await visit(MORE, { at: LATER });
    expect(localStorage.getItem(KEY)).toContain('"shown":["02"]');
    fireEvent.click(
      screen.getByRole("button", {
        name: "Apagar o histórico deste navegador",
      }),
    );
    await act(async () => undefined);
    expect(localStorage.getItem(KEY)).not.toContain("shown");
  });

  it("writes nothing during the tour, and celebrates after it", async () => {
    await visit(BOTH, { hash: LIST });
    const before = localStorage.getItem(KEY);
    setTour({ step: 0, before: null, lent: "" });
    await visit(MORE, { at: LATER });
    expect(localStorage.getItem(KEY)).toBe(before);
    act(() => setTour(null));
    expect(title()).toBe(CHEERS);
  });
});

describe("a course left in the degree that had no section", () => {
  const degree = curriculum("FGA0001", "MAT0025");
  const hash = "/#m=9999-1&c=gama&s=disciplinas";
  const before = { MAT0025: { ...CALCULUS, unit: "FCTE" } };

  it("waits for the degree, says it opened and puts it on the list in one touch", async () => {
    await visit(before, { hash, degree });
    expect(notice()).toBeNull();
    await visit(
      { ...before, FGA0001: { sections: { "01": "35M12" } } },
      { at: LATER, degree },
    );
    expect(notice()?.textContent).toContain(
      "Nome Fga0001turma 01 · ter e qui 08:00–09:50 · Gama",
    );
    expect(
      within(notice() as HTMLElement).getByRole("button", {
        name: "Escolher disciplinas",
      }),
    ).toBeTruthy();
    touch("Quero pegar Nome Fga0001");
    expect(window.location.hash).toContain("d=FGA0001");
    touch("Refazer as grades");
    expect(window.location.hash).toContain("s=grades");
  });

  it("says nothing of a final project, which never was one without a section", async () => {
    const project = curriculum(["FGA0001", "TRABALHO DE CONCLUSÃO DE CURSO 1"]);
    await visit(before, { hash, degree: project });
    await visit(
      { ...before, FGA0001: { sections: { "01": "35M12" } } },
      { at: LATER, degree: project },
    );
    expect(notice()).toBeNull();
  });

  it("goes to choose the courses when none is on the list", async () => {
    await visit(before, { hash: "/#m=9999-1&c=gama&s=inicio", degree });
    await visit(
      { ...before, FGA0001: { sections: { "01": "35M12" } } },
      { at: LATER, degree },
    );
    touch("Escolher disciplinas");
    expect(window.location.hash).toContain("s=disciplinas");
    expect(notice()).toBeNull();
  });

  it("takes to where the one that counts as it is accepted, and is still unread", async () => {
    const missing = { FGA0001: { equivalents: [["FGA0002"]] }, FGA0002: {} };
    const now = { ...before, FGA0002: { sections: { "01": "35M12" } } };
    await visit(before, { hash, degree, missing });
    await visit(now, { at: LATER, degree, missing });
    expect(notice()?.textContent).toContain("FGA0002 conta como Nome Fga0001.");
    touch("Ver e aceitar");
    expect(notice()).toBeNull();
    expect(window.location.hash).toContain("s=disciplinas");
    await visit(now, { at: LATER, degree, missing });
    expect(notice()).not.toBeNull();
  });

  it("keeps both ways to count for one course and the single way for another", async () => {
    const missing = {
      FGA0001: {
        equivalents: [
          ["FGA0002", "FGA0003"],
          ["FGA0002", "FGA0004"],
        ],
      },
      FGA0005: { equivalents: [["FGA0002"]] },
      FGA0002: {},
    };
    const section = { sections: { "01": "35M12" } };
    const old = { ...before, FGA0003: section, FGA0004: section };
    const list = "/#d=FGA0001,FGA0005&c=gama&s=disciplinas";
    await visit(old, { hash: list, missing });
    await visit({ ...old, FGA0002: section }, { at: LATER, missing });
    const card = within(notice() as HTMLElement);
    expect(
      card.getByText(
        "FGA0002 conta como Nome Fga0001, junto com Nome Fga0003 ou Nome Fga0004.",
      ),
    ).toBeTruthy();
    expect(card.getByText("FGA0002 conta como Nome Fga0005.")).toBeTruthy();
    expect(card.getAllByText(/turma 01/)).toHaveLength(1);
  });

  it("goes to the equivalents for one on the list, and asks nothing once accepted", async () => {
    const missing = {
      FGA0001: { equivalents: [["FGA0002", "FGA0003"], ["FGA0004"]] },
      FGA0002: {},
      FGA0003: {},
      FGA0004: {},
    };
    const section = { sections: { "01": "35M12" } };
    const now = {
      ...before,
      FGA0002: section,
      FGA0003: section,
      FGA0004: section,
    };
    const list = "/#d=FGA0001&c=gama&q=FGA0004&s=disciplinas";
    await visit(before, { hash: list, missing });
    await visit(now, { at: LATER, missing });
    expect(notice()?.textContent).toContain(
      "FGA0002 conta como Nome Fga0001, junto com Nome Fga0003.",
    );
    const buttons = within(notice() as HTMLElement).getAllByRole("button", {
      name: "Ver e aceitar",
    });
    expect(buttons).toHaveLength(2);
    fireEvent.click(buttons[0]);
    expect(window.location.hash).toContain("s=equivalentes");
  });
});

describe("what stays on the device", () => {
  const seen = () => JSON.parse(localStorage.getItem(KEY) ?? "null");

  it("is one list of this term, with codes, names and times only", async () => {
    await visit(BOTH, { hash: LIST });
    expect(seen()).toEqual({
      version: 1,
      term: "2027.1",
      courses: {
        MAT0025: {
          at: "2026-12-19",
          name: "Cálculo 1",
          unit: "FCTE",
          sections: { "01": "3.0.3.0.0.0" },
        },
        IFD0171: {
          at: "2026-12-19",
          name: "Física 1",
          unit: "FCTE",
          sections: { "01": "0.3.0.3.0.0" },
        },
      },
    });
  });

  it("starts over in another term", async () => {
    await visit(BOTH, { hash: LIST });
    await visit(MORE, { at: "2027-06-20", term: "2027.2" });
    expect(notice()).toBeNull();
    expect(seen().term).toBe("2027.2");
  });

  it("starts over when it is in an old shape or was edited by hand", async () => {
    for (const odd of [
      "{",
      "null",
      '["MAT0025-01"]',
      '{"term":"2027.1","sections":["MAT0025-01"]}',
      '{"version":1,"term":"2027.1","courses":{"MAT0025":{"at":"2026-12-19"}}}',
    ]) {
      localStorage.setItem(KEY, odd);
      await visit(MORE, { hash: LIST });
      expect(notice()).toBeNull();
      expect(Object.keys(seen().courses)).toEqual(["MAT0025", "IFD0171"]);
    }
  });

  it("does without a blocked storage", async () => {
    for (const method of ["getItem", "setItem", "removeItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error("blocked");
      });
    }
    await visit(BOTH, { hash: LIST });
    await visit(MORE, { at: LATER });
    expect(notice()).toBeNull();
  });

  it("does not tell the same forever when there is no room to write", async () => {
    await visit(BOTH, { hash: LIST });
    await visit(MORE, { at: LATER });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    touch("Entendi");
    await visit(MORE, { at: LATER });
    expect(notice()).toBeNull();
  });

  it("leaves with the transcript, except for what is still on the list", async () => {
    localStorage.setItem(
      "gradear.transcript",
      JSON.stringify({ passed: ["FGA0009"], pending: ["FGA0001"], names: {} }),
    );
    await visit(
      {
        ...BOTH,
        FGA0001: { name: "LÍNGUA PORTUGUESA", sections: { "01": "24M12" } },
        FGA0002: { name: "LÍNGUA PORTUGUESA", sections: { "01": "24M12" } },
      },
      { hash: "/#d=MAT0025&c=gama&s=historico" },
    );
    expect(Object.keys(seen().courses)).toEqual(["MAT0025", "FGA0001"]);
    expect(seen().courses.FGA0001.peers).toEqual({ "01": ["FGA0002"] });
    fireEvent.click(
      screen.getByRole("button", {
        name: "Apagar o histórico deste navegador",
      }),
    );
    await act(async () => undefined);
    expect(Object.keys(seen().courses)).toEqual(["MAT0025"]);
    expect(seen().courses.FGA0001).toBeUndefined();
  });

  it("is quiet during the tour, whose courses are not the student's", async () => {
    await visit(BOTH, { hash: LIST });
    const before = seen();
    setTour({ step: 0, before: null, lent: "" });
    await visit(MORE, { at: LATER });
    expect(notice()).toBeNull();
    expect(seen()).toEqual(before);
    act(() => setTour(null));
    expect(notice()).not.toBeNull();
  });

  it("waits for the campuses of the degree before it compares", async () => {
    const degree = curriculum("MAT0025");
    const darcy = (...ids: string[]) => ({
      MAT0025: {
        ...CALCULUS,
        unit: "FCTE",
        sections: Object.fromEntries(
          ids.map((id) => [
            id,
            { meetingTimes: `24M${id}`, campus: "darcy-ribeiro" },
          ]),
        ),
      },
    });
    // The address has no campus: it comes from the degree, after the first screen.
    const hash = "/#d=MAT0025&m=9999-1&s=disciplinas";
    await visit(darcy("1"), { hash, degree });
    await visit(darcy("1", "2"), { at: LATER, hash, degree });
    expect(notice()?.textContent).toContain("turma 2 · seg e qua");
    await visit(darcy("1", "2"), { at: LATER, hash, degree });
    expect(notice()).not.toBeNull();
  });
});
