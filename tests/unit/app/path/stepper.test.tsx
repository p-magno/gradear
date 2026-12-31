// @vitest-environment jsdom
import { act, cleanup, fireEvent, screen } from "@testing-library/react";
import { renderPlanner as render } from "../../../fixtures/render-planner";
import { afterEach, describe, expect, it } from "vitest";
import { Stepper } from "../../../../src/app/path/stepper";
import { WorkspaceProvider } from "../../../../src/app/planner/workspace";
import { spawn, term } from "../entry/world";

afterEach(() => {
  cleanup();
  localStorage.clear();
  window.history.replaceState(null, "", "/");
});

async function open(hash: string, record?: object) {
  localStorage.clear();
  if (record) {
    localStorage.setItem("gradear.transcript", JSON.stringify(record));
  }
  window.history.replaceState(null, "", hash);
  render(
    <WorkspaceProvider term={term} spawn={spawn}>
      <Stepper />
    </WorkspaceProvider>,
  );
  await act(async () => undefined);
}
const stops = () => screen.getAllByRole<HTMLButtonElement>("button");

describe("Stepper", () => {
  it("has four stops, and marks where the student is", async () => {
    await open("/#s=inicio");
    expect(stops().map((b) => b.textContent)).toEqual([
      "1Já cursei",
      "2Quero pegar",
      "3Achar a grade",
      "4Levar ao SIGAA",
    ]);
    expect(stops()[0].getAttribute("aria-current")).toBe("step");
    expect(stops().filter((b) => b.getAttribute("aria-current"))).toHaveLength(
      1,
    );
  });

  it("does not go ahead before there is something to take", async () => {
    await open("/#s=inicio");
    expect(stops().map((b) => b.disabled)).toEqual([true, false, true, true]);
    fireEvent.click(stops()[1]);
    expect(window.location.hash).toContain("s=disciplinas");
    expect(stops()[1].getAttribute("aria-current")).toBe("step");
  });

  it("leads back from a screen that belongs to a stop", async () => {
    await open("/#s=historico");
    expect(stops()[0].getAttribute("aria-current")).toBe("step");
    expect(stops()[0].disabled).toBe(false);
    fireEvent.click(stops()[0]);
    expect(window.location.hash).toContain("s=inicio");
    expect(stops()[0].disabled).toBe(true);
  });

  it("leads back to the first stop from the marking by hand", async () => {
    await open("/#s=curso");
    expect(stops()[0].disabled).toBe(false);
    fireEvent.click(stops()[0]);
    expect(window.location.hash).toContain("s=inicio");
  });

  it("goes on and back with a course chosen, and says what is done", async () => {
    await open("/#d=FGA0157&s=disciplinas", {
      passed: ["MAT0025"],
      pending: [],
      names: {},
    });
    expect(stops()[0].textContent).toBe("Já cursei (feito)");
    expect(stops()[2].disabled).toBe(false);
    fireEvent.click(stops()[2]);
    expect(window.location.hash).toContain("s=caminho");
    expect(stops()[1].textContent).toBe("Quero pegar (feito)");
    fireEvent.click(stops()[0]);
    expect(window.location.hash).toContain("s=inicio");
    expect(window.location.hash).toContain("d=FGA0157");
  });
});
