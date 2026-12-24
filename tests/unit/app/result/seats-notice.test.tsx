// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SeatsNotice } from "../../../../src/app/result/seats-notice";

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const at = (instant: string) => vi.setSystemTime(new Date(instant));

describe("SeatsNotice", () => {
  it("says that some or all of the free seats may be reserved, that the number is unknown, and where to check", () => {
    at("2027-03-06T10:00:00-03:00");
    render(<SeatsNotice term="2027.1" />);
    const text = screen.getByText(/vagas livres/).textContent;
    expect(text).toContain(
      "ou até todas, podem ser reservadas para outros cursos",
    );
    expect(text).toContain("não informa quantas");
    expect(text).toContain("tela de matrícula do SIGAA");
  });

  it("says that the reservation no longer applies in the extraordinary enrollment", () => {
    at("2027-03-12T10:00:00-03:00");
    render(<SeatsNotice term="2027.1" />);
    const text = screen.getByText(/matrícula extraordinária/).textContent;
    expect(text).toContain("deixa de valer");
    expect(text).toContain("ordem de chegada");
    expect(text).not.toContain("reservadas");
  });

  it("changes by itself on a page left open", () => {
    at("2027-03-10T13:59:30-03:00");
    const { container } = render(<SeatsNotice term="2027.1" />);
    expect(container.textContent).toBe("");
    act(() => vi.advanceTimersByTime(60_000));
    expect(container.textContent).toContain("ordem de chegada");
  });

  it("says nothing after the enrollment, nor in a term without dates", () => {
    at("2027-03-16T00:00:00-03:00");
    const { container, rerender } = render(<SeatsNotice term="2027.1" />);
    expect(container.textContent).toBe("");
    at("2027-03-06T10:00:00-03:00");
    rerender(<SeatsNotice term="2027.2" />);
    expect(container.textContent).toBe("");
  });

  it("leaves the date of the build out of the page", () => {
    at("2027-03-06T10:00:00-03:00");
    expect(renderToString(<SeatsNotice term="2027.1" />)).toBe("");
  });
});
