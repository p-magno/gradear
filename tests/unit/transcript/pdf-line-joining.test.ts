import { describe, expect, it } from "vitest";
import { itemsToLines } from "../../../src/transcript/pdf-lines";

const item = (str: string, x: number, y: number) => ({
  str,
  transform: [1, 0, 0, 1, x, y],
});

describe("pieces of text of a page", () => {
  it("are one line when two units apart in height, and two lines beyond", () => {
    expect(itemsToLines([item("a", 0, 700), item("b", 10, 698)])).toEqual([
      "a b",
    ]);
    expect(itemsToLines([item("a", 0, 700), item("b", 10, 697)])).toEqual([
      "a",
      "b",
    ]);
  });

  it("are joined by a single space whatever space they carry", () => {
    expect(itemsToLines([item(" a ", 0, 700), item(" b ", 10, 700)])).toEqual([
      "a b",
    ]);
  });
});
