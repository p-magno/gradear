// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import Home from "../../../src/app/page";
import { SITE_DESCRIPTION, SITE_NAME } from "../../../src/app/site";

afterEach(cleanup);

describe("Home", () => {
  it("shows the site name as the main heading", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe(
      SITE_NAME,
    );
  });

  it("shows the site description", () => {
    render(<Home />);
    expect(screen.getByText(SITE_DESCRIPTION)).toBeTruthy();
  });
});
