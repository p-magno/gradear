// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  OLD_ADDRESS_SCRIPT,
  leaveOldAddress,
} from "../../../src/app/old-address";
import { SITE_URL } from "../../../src/app/site";

const SAVED = "#t=2027.1&c=FGA0001";

function visit(address: string) {
  const { hostname, pathname, search, hash } = new URL(address);
  const replace = vi.fn();
  leaveOldAddress({ hostname, pathname, search, hash, replace });
  return replace;
}

beforeEach(() => localStorage.clear());
afterEach(() => vi.restoreAllMocks());

describe("leaveOldAddress", () => {
  it.each([
    SITE_URL,
    "http://localhost:3000/",
    "https://gradear-git-main-p-magno.vercel.app/",
    "https://notgradear.vercel.app/",
  ])("stays at %s", (address) => {
    localStorage.setItem("gradear.choices", SAVED);
    expect(visit(address)).not.toHaveBeenCalled();
  });

  it("takes the same page to the new address", () => {
    expect(
      visit("https://gradear.vercel.app/opinioes?a=1"),
    ).toHaveBeenCalledWith(`${SITE_URL}/opinioes?a=1`);
  });

  it("takes along the choices saved on this device", () => {
    localStorage.setItem("gradear.choices", SAVED);
    expect(visit("https://gradear.vercel.app/")).toHaveBeenCalledWith(
      `${SITE_URL}/${SAVED}`,
    );
  });

  it("keeps a shared link as it was sent, over what is saved", () => {
    localStorage.setItem("gradear.choices", SAVED);
    expect(visit("https://gradear.vercel.app/#t=2027.1")).toHaveBeenCalledWith(
      `${SITE_URL}/#t=2027.1`,
    );
  });

  it("never puts the transcript in the address (ADR 0009)", () => {
    localStorage.setItem("gradear.transcript", '{"passed":["MAT0025"]}');
    expect(visit("https://gradear.vercel.app/")).toHaveBeenCalledWith(
      `${SITE_URL}/`,
    );
  });

  it("leaves even when the storage is blocked", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("blocked");
    });
    expect(visit("https://gradear.vercel.app/")).toHaveBeenCalledWith(
      `${SITE_URL}/`,
    );
  });
});

describe("OLD_ADDRESS_SCRIPT", () => {
  it("runs alone, with nothing from outside the function", () => {
    const replace = vi.fn();
    const location = {
      hostname: "gradear.vercel.app",
      pathname: "/",
      search: "",
      hash: "#x",
      replace,
    };
    new Function("location", "localStorage", OLD_ADDRESS_SCRIPT)(location, {});
    expect(replace).toHaveBeenCalledWith(`${SITE_URL}/#x`);
  });
});
