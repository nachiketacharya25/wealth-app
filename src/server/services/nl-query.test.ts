import { describe, expect, it } from "vitest";
import { parseQuery } from "./nl-query";

const merchants = ["Swiggy", "Swiggy Instamart", "Zomato", "Uber", "Amazon"];
const now = new Date("2026-09-18T09:30:00Z");

describe("parseQuery", () => {
  it("parses the spec example", () => {
    const { filter } = parseQuery("Show me all Swiggy transactions above ₹500 this month", merchants, now);
    expect(filter.merchant).toBe("swiggy");
    expect(filter.min).toBe(50000);
    expect(filter.from).toBe("2026-09-01");
    expect(filter.to).toBe("2026-09-18");
  });

  it("prefers the longest merchant match", () => {
    expect(parseQuery("swiggy instamart last month", merchants, now).filter.merchant).toBe("swiggy instamart");
  });

  it("understands amounts with units and ranges", () => {
    const { filter } = parseQuery("between 1k and 2.5k on upi", merchants, now);
    expect(filter.min).toBe(100000);
    expect(filter.max).toBe(250000);
    expect(filter.methods).toEqual(["UPI"]);
  });

  it("maps category words", () => {
    const { filter } = parseQuery("food spending last 30 days", merchants, now);
    expect(filter.categories).toEqual(["food"]);
    expect(filter.from).toBe("2026-08-20");
  });

  it("parses a named month in the past", () => {
    const { filter } = parseQuery("amazon in march", merchants, now);
    expect(filter.from).toBe("2026-03-01");
    expect(filter.to).toBe("2026-03-31");
  });

  it("falls back to free text", () => {
    expect(parseQuery("netflix", merchants, now).filter.text).toBe("netflix");
  });
});
