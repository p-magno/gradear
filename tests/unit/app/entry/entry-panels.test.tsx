// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { readOffering } from "../../../../src/adapters/unb/offering";
import { readReviews } from "../../../../src/adapters/unb/reviews";
import { CampusPanel } from "../../../../src/app/entry/campus-panel";
import { Start } from "../../../../src/app/entry/start";
import { travelMinutes } from "../../../../src/adapters/unb/campus";
import { type PlanRequest, plan } from "../../../../src/planner/plan";
import { WorkspaceProvider } from "../../../../src/app/planner/workspace";

const sampleOf = (name: string) =>
  JSON.parse(readFileSync(`data/sample/${name}.json`, "utf8"));
const count = (campus: string) =>
  readOffering(sampleOf("offering"))
    .courses.flatMap((c) => c.sections)
    .filter((section) => section.campus === campus).length;
const term = {
  offering: readOffering(sampleOf("offering")),
  reviews: readReviews([sampleOf("reviews-undb")]),
  reviewsPublished: true,
  sample: true,
};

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

function open(panel: "start" | "campus", hash = "/", data: typeof term = term) {
  window.localStorage.clear();
  window.history.replaceState(null, "", hash);
  return render(
    <WorkspaceProvider term={data} spawn={spawn}>
      {panel === "start" ? <Start /> : <CampusPanel />}
    </WorkspaceProvider>,
  );
}
beforeEach(() => window.localStorage.clear());
afterEach(cleanup);

describe("Start", () => {
  it("offers the PDF and the search, with a week that is only an example", () => {
    open("start");
    expect(
      screen.getByRole("heading", {
        name: "Quais disciplinas você quer cursar?",
      }),
    ).toBeTruthy();
    expect(screen.getByLabelText("Abrir PDF do histórico")).toBeTruthy();
    expect(screen.getByText(/nunca é enviado/)).toBeTruthy();
    expect(
      screen.getByRole("heading", { name: /Uma semana possível/ }),
    ).toBeTruthy();
    expect(screen.getByText("exemplo")).toBeTruthy();
  });

  it("goes to the search", () => {
    open("start");
    fireEvent.click(screen.getByRole("button", { name: /Buscar disciplinas/ }));
    expect(window.location.hash).toContain("s=disciplinas");
  });

  it("opens the example week and keeps its courses as the student's choice", async () => {
    open("start");
    await act(async () => undefined);
    fireEvent.click(screen.getByRole("button", { name: /Ver esta semana/ }));
    expect(window.location.hash).toContain("s=semana");
    expect(window.location.hash).toContain("d=");
  });

  it("explains where the note of the example comes from", () => {
    open("start");
    fireEvent.click(screen.getByText("Ver a nota do exemplo"));
    expect(screen.getAllByText(/pontos/).length).toBeGreaterThan(0);
  });
});

describe("CampusPanel", () => {
  it("shows how many sections each campus brings and the travel time", () => {
    open("campus");
    expect(
      screen.getByRole("heading", {
        name: "Em quais campi você aceita aulas?",
      }),
    ).toBeTruthy();
    const gama = screen.getByRole("button", { name: /Gama/ });
    expect(gama.getAttribute("aria-pressed")).toBe("true");
    expect(gama.textContent).toMatch(new RegExp(`${count("gama")} turmas`));
    expect(
      screen.getByRole("button", { name: /Darcy Ribeiro/ }).textContent,
    ).toMatch(new RegExp(`${count("darcy-ribeiro")} turmas`));
    expect(screen.getByText(/90 minutos/)).toBeTruthy();
  });

  it("takes the other campus in and writes it in the address", () => {
    open("campus");
    fireEvent.click(screen.getByRole("button", { name: /Darcy Ribeiro/ }));
    expect(window.location.hash).toContain("c=gama.darcy-ribeiro");
    expect(
      screen.getByText(
        new RegExp(`${count("gama") + count("darcy-ribeiro")} turmas na busca`),
      ),
    ).toBeTruthy();
  });

  it("never lets the last campus go", () => {
    open("campus");
    const gama = screen.getByRole("button", { name: /Gama/ });
    expect(gama.hasAttribute("disabled")).toBe(true);
  });
});

const gamaCode = term.offering.courses.find((c) =>
  c.sections.some((section) => section.campus === "gama"),
)?.code as string;

describe("Start never takes the student's choices", () => {
  it("keeps what the student chose when there is no schedule to open", async () => {
    open("start", "/#d=XXX0001");
    await act(async () => undefined);
    fireEvent.click(
      screen.getByRole("button", { name: /Ver minhas disciplinas/ }),
    );
    expect(window.location.hash).toContain("d=XXX0001");
    expect(window.location.hash).not.toContain(gamaCode);
    expect(window.location.hash).toContain("s=disciplinas");
  });

  it("leaves the pending courses of the transcript out until the student marks them", async () => {
    const weekWith = async (record: object) => {
      window.localStorage.clear();
      window.localStorage.setItem("gradear.transcript", JSON.stringify(record));
      window.history.replaceState(null, "", "/");
      render(
        <WorkspaceProvider term={term} spawn={spawn}>
          <Start />
        </WorkspaceProvider>,
      );
      await act(async () => undefined);
      if (record !== NONE) {
        expect((screen.getByRole("checkbox") as HTMLInputElement).checked).toBe(
          false,
        );
      }
      fireEvent.click(screen.getByRole("button", { name: /Ver esta semana/ }));
      const hash = window.location.hash;
      cleanup();
      return hash;
    };
    const NONE = { passed: [], pending: [], names: {} };
    const last = term.offering.courses
      .filter((c) => c.sections.some((section) => section.campus === "gama"))
      .at(-1)?.code;
    expect(await weekWith({ passed: [], pending: [last], names: {} })).toBe(
      await weekWith(NONE),
    );
  });

  it("takes the pending courses to the address only after the student marks them", async () => {
    window.localStorage.setItem(
      "gradear.transcript",
      JSON.stringify({ passed: [], pending: [gamaCode], names: {} }),
    );
    window.history.replaceState(null, "", "/");
    render(
      <WorkspaceProvider term={term} spawn={spawn}>
        <Start />
      </WorkspaceProvider>,
    );
    await act(async () => undefined);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(
      screen.getByRole("button", { name: /Seguir para o caminho guiado/ }),
    );
    expect(window.location.hash).toContain(gamaCode);
    expect(window.location.hash).toContain("s=caminho");
  });
});

describe("CampusPanel, sections without a campus", () => {
  it("counts them and says so", () => {
    const first = term.offering.courses.find((c) =>
      c.sections.some((section) => section.campus === "gama"),
    ) as (typeof term.offering.courses)[number];
    const changed = {
      ...term,
      offering: {
        ...term.offering,
        courses: term.offering.courses.map((c) =>
          c === first
            ? {
                ...c,
                sections: c.sections.map((section, i) =>
                  i === 0 ? { ...section, campus: "unknown" } : section,
                ),
              }
            : c,
        ),
      },
    };
    open("campus", "/", changed);
    expect(screen.getByText(/1 com campus não informado/)).toBeTruthy();
  });
});
