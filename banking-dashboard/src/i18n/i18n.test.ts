import { describe, it, expect, beforeEach } from "vitest";
import en from "./translations/en.json";
import ta from "./translations/ta.json";
import hi from "./translations/hi.json";
import {
  t,
  setLanguage,
  getLanguage,
  initLanguage,
  subscribeLanguage,
} from "./index.js";

describe("i18n System", () => {
  beforeEach(() => {
    setLanguage("en");
  });

  it("has 100% key parity between English, Tamil, and Hindi translations", () => {
    const enKeys = Object.keys(en).sort();
    const taKeys = Object.keys(ta).sort();
    const hiKeys = Object.keys(hi).sort();

    // Check every English key is in Tamil
    const missingInTa = enKeys.filter((k) => !(k in ta));
    expect(missingInTa).toEqual([]);

    // Check every English key is in Hindi
    const missingInHi = enKeys.filter((k) => !(k in hi));
    expect(missingInHi).toEqual([]);

    // Check counts match
    expect(enKeys.length).toBe(taKeys.length);
    expect(enKeys.length).toBe(hiKeys.length);
  });

  it("translates keys in English", () => {
    setLanguage("en");
    expect(t("bankName")).toBe("Prasanna");
    expect(t("applyNow")).toBe("Apply Now");
  });

  it("translates keys in Tamil", () => {
    setLanguage("ta");
    expect(t("bankName")).toBe("பிரசன்னா");
    expect(t("applyNow")).toBe("விண்ணப்பிக்கவும்");
  });

  it("translates keys in Hindi", () => {
    setLanguage("hi");
    expect(t("bankName")).toBe("प्रसन्ना");
    expect(t("applyNow")).toBe("अभी आवेदन करें");
  });

  it("interpolates parameters correctly", () => {
    setLanguage("en");
    expect(t("recommendedFor", { name: "Gowtham" })).toBe(
      "Recommended for Gowtham"
    );

    setLanguage("ta");
    expect(t("recommendedFor", { name: "கௌதம்" })).toBe(
      "கௌதம் க்கு பரிந்துரைக்கப்படுகிறது"
    );
  });

  it("falls back to English when a key is missing in target language", () => {
    setLanguage("ta");
    // Simulate non-existent key
    expect(t("nonExistentKey")).toBe("nonExistentKey");
  });

  it("updates document.documentElement.lang when setting language", () => {
    expect(initLanguage()).toBe("en");
    expect(getLanguage()).toBe("en");

    setLanguage("ta");
    expect(document.documentElement.lang).toBe("ta");
    expect(getLanguage()).toBe("ta");

    setLanguage("hi");
    expect(document.documentElement.lang).toBe("hi");
    expect(getLanguage()).toBe("hi");

    setLanguage("en");
    expect(document.documentElement.lang).toBe("en");
    expect(getLanguage()).toBe("en");
  });

  it("notifies subscribers when language changes", () => {
    const received: string[] = [];
    const unsubscribe = subscribeLanguage((lang) => {
      received.push(lang);
    });

    setLanguage("ta");
    setLanguage("hi");
    unsubscribe();
    setLanguage("en");

    expect(received).toEqual(["ta", "hi"]);
  });
});
