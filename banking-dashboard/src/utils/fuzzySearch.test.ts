import { describe, it, expect } from "vitest";
import { fuzzyMatch, matchesCommandItem } from "./fuzzySearch.js";

describe("fuzzySearch utility", () => {
  it("matches identical strings and substrings", () => {
    expect(fuzzyMatch("home", "Home Loan")).toBe(true);
    expect(fuzzyMatch("loan", "Personal Loan")).toBe(true);
    expect(fuzzyMatch("gowtham", "Gowtham Raj")).toBe(true);
  });

  it("matches subsequence letters in order", () => {
    expect(fuzzyMatch("hl", "Home Loan")).toBe(true);
    expect(fuzzyMatch("pl", "Personal Loan")).toBe(true);
    expect(fuzzyMatch("trf", "Transfer Funds")).toBe(true);
    expect(fuzzyMatch("cs", "Credit Score")).toBe(true);
  });

  it("rejects non-matching patterns", () => {
    expect(fuzzyMatch("xyz", "Home Loan")).toBe(false);
    expect(fuzzyMatch("pl", "Savings Account")).toBe(false);
  });

  it("handles empty or whitespace patterns", () => {
    expect(fuzzyMatch("", "Anything")).toBe(true);
    expect(fuzzyMatch("   ", "Anything")).toBe(true);
  });

  it("matchesCommandItem searches across title, category and keywords", () => {
    expect(
      matchesCommandItem("rtgs", "Transfer Funds", "Actions", "neft rtgs imps")
    ).toBe(true);
    expect(
      matchesCommandItem("chennai", "Gowtham Raj", "Customers", "Chennai Salaried")
    ).toBe(true);
    expect(
      matchesCommandItem("gold", "Asset Loan", "Products", "ln-006 gold loan")
    ).toBe(true);
    expect(
      matchesCommandItem("unknown", "Title", "Category", "none")
    ).toBe(false);
  });
});

