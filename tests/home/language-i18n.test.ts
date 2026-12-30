import { describe, expect, it } from "vitest";
import {
  getLanguageOption,
  getTranslation,
  isSupportedLanguage,
  LANGUAGE_OPTIONS,
} from "../../src/lib/i18n/translations";

describe("Storefront multi-language selector contracts", () => {
  it("lists all 5 Indian storefront languages in reference order", () => {
    expect(LANGUAGE_OPTIONS.map((o) => o.code)).toEqual([
      "en",
      "ta",
      "hi",
      "te",
      "ml",
    ]);
    expect(LANGUAGE_OPTIONS.map((o) => o.shortCode)).toEqual([
      "EN",
      "த",
      "हि",
      "తె",
      "മ",
    ]);
  });

  it("validates supported codes and returns localized copy per language", () => {
    expect(isSupportedLanguage("hi")).toBe(true);
    expect(isSupportedLanguage("fr")).toBe(false);
    expect(getLanguageOption("ta").nativeLabel).toBe("தமிழ்");
    expect(getTranslation("hi").announcement.text).toContain("शिपरॉकेट डिलीवरी");
    expect(getTranslation("te").modal.apply).toBe("వర్తింపజేయి");
    expect(getTranslation("ml").hero.pill).toBe("ഉത്സവ ശേഖരം");
  });
});
