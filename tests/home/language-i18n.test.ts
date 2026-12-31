import { describe, expect, it } from "vitest";
import {
  getLanguageOption,
  getTranslation,
  isSupportedLanguage,
  LANGUAGE_OPTIONS,
} from "../../src/lib/i18n/translations";

describe("Storefront multi-language selector contracts", () => {
  it("lists all 6 Indian storefront languages in reference order", () => {
    expect(LANGUAGE_OPTIONS.map((o) => o.code)).toEqual([
      "en",
      "ta",
      "hi",
      "te",
      "ml",
      "kn",
    ]);
    expect(LANGUAGE_OPTIONS.map((o) => o.shortCode)).toEqual([
      "EN",
      "த",
      "हि",
      "తె",
      "മ",
      "ಕ",
    ]);
  });

  it("validates supported codes and returns localized copy per language", () => {
    expect(isSupportedLanguage("hi")).toBe(true);
    expect(isSupportedLanguage("kn")).toBe(true);
    expect(isSupportedLanguage("fr")).toBe(false);
    expect(getLanguageOption("ta").nativeLabel).toBe("தமிழ்");
    expect(getLanguageOption("kn").nativeLabel).toBe("ಕನ್ನಡ");
    expect(getTranslation("hi").announcement.text).toContain("शिपरॉकेट डिलीवरी");
    expect(getTranslation("te").modal.apply).toBe("వర్తింపజేయి");
    expect(getTranslation("ml").hero.pill).toBe("ഉത്സവ ശേഖരം");
    expect(getTranslation("kn").modal.apply).toBe("ಅನ್ವಯಿಸಿ");
    expect(getTranslation("kn").catalog.addToBag).toBe("ಬ್ಯಾಗ್‌ಗೆ ಸೇರಿಸಿ");
    expect(getTranslation("kn").cart.title).not.toBe(getTranslation("en").cart.title);
    expect(getTranslation("kn").checkout.title).not.toBe(getTranslation("en").checkout.title);
    expect(getTranslation("kn").auth.signInBtn).not.toBe(getTranslation("en").auth.signInBtn);
  });
});
