import { it, expect } from "vitest";
import { startingVariant } from "./catalogPrice";

const options = [
  { size: "M", stock: 1, additionalPrice: "110" },
  { size: "S", stock: 0, additionalPrice: "0" },
  { size: "L", stock: 2, additionalPrice: "25" },
  { size: "M", stock: 1, additionalPrice: "95" },
];
it("uses the lowest available option for the selected size", () => {
  expect(startingVariant(options)).toBe(options[2]);
  expect(startingVariant(options, "M")).toBe(options[3]);
  expect(startingVariant(options, "S")).toBe(options[2]);
  expect(startingVariant([])).toBeNull();
});
it("shows the cheapest price when sold out", () => {
  expect(startingVariant(options.map((v) => ({ ...v, stock: 0 })))?.size).toBe("S");
});
