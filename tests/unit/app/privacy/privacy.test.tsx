// @vitest-environment jsdom
import { cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Footer } from "../../../../src/app/footer";
import Privacy, { CORRECTION_URL } from "../../../../src/app/privacidade/page";

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
});

describe("privacy page", () => {
  it("offers a private correction alongside GitHub only with a public address", () => {
    vi.stubEnv("NEXT_PUBLIC_CORRECTION_EMAIL", "correcoes@example.org");
    render(
      <>
        <Privacy />
        <Footer />
      </>,
    );
    const links = screen.getAllByRole("link", {
      name: "Pedir correção por e-mail",
    });
    expect(links.map((a) => a.getAttribute("href"))).toEqual(
      Array(2).fill("mailto:correcoes@example.org"),
    );
    expect(screen.getByText(/pedido no GitHub é público/)).toBeTruthy();
  });
  it.each([undefined, " ", "contato@example.org?bcc=outro@example.org"])(
    "omits missing or unsafe mail links (%s)",
    (address) => {
      vi.stubEnv("NEXT_PUBLIC_CORRECTION_EMAIL", address);
      render(
        <>
          <Privacy />
          <Footer />
        </>,
      );
      expect(screen.queryByRole("link", { name: /por e-mail/ })).toBeNull();
    },
  );
  it("says what stays on the device, what reaches a server and where the data come from", () => {
    render(<Privacy />);
    expect(
      screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent),
    ).toEqual([
      "O que fica no seu aparelho",
      "O que chega ao servidor",
      "De onde vêm os dados",
      "Pedir correção ou retirada",
    ]);
    expect(screen.getByText(/nunca é enviado/)).toBeTruthy();
  });
  it("sends a correction to the public issue form", () => {
    render(<Privacy />);
    expect(
      screen
        .getByRole("link", { name: "Pedir correção no GitHub" })
        .getAttribute("href"),
    ).toBe(CORRECTION_URL);
    expect(CORRECTION_URL).toContain("template=correcao-de-dados.yml");
  });
});

describe("footer", () => {
  it("links privacy, corrections and the code on every page", () => {
    vi.stubEnv("NEXT_PUBLIC_CORRECTION_EMAIL", undefined);
    render(<Footer />);
    const nav = screen.getByRole("navigation", { name: "Rodapé" });
    expect(
      within(nav)
        .getAllByRole("link")
        .map((a) => [a.textContent, a.getAttribute("href")]),
    ).toEqual([
      ["Privacidade", "/privacidade"],
      ["Pedir correção", CORRECTION_URL],
      ["Código aberto (AGPL-3.0)", "https://github.com/p-magno/gradear"],
    ]);
  });
});
