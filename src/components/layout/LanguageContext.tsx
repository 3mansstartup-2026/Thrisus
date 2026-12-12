"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { LanguageSelectorModal } from "@/components/layout/LanguageSelectorModal";
import {
  getLanguageOption,
  getTranslation,
  isSupportedLanguage,
  type LanguageOption,
  type StorefrontTranslation,
  type SupportedLanguage,
} from "@/lib/i18n/translations";

const LANGUAGE_STORAGE_KEY = "thrisus_lang";

interface LanguageContextValue {
  language: SupportedLanguage;
  languageOption: LanguageOption;
  t: StorefrontTranslation;
  isModalOpen: boolean;
  openModal: () => void;
  closeModal: () => void;
  applyLanguage: (nextLang: SupportedLanguage) => void;
}

const DEFAULT_VALUE: LanguageContextValue = {
  language: "en",
  languageOption: getLanguageOption("en"),
  t: getTranslation("en"),
  isModalOpen: false,
  openModal: () => {},
  closeModal: () => {},
  applyLanguage: () => {},
};

const LanguageContext = createContext<LanguageContextValue>(DEFAULT_VALUE);

export function useLanguage(): LanguageContextValue {
  return useContext(LanguageContext);
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<SupportedLanguage>("en");
  const [isModalOpen, setIsModalOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(LANGUAGE_STORAGE_KEY);
      if (isSupportedLanguage(saved)) {
        // Hydrate saved preference after mount to keep SSR markup deterministic.
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setLanguage(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, []);

  const openModal = useCallback(() => setIsModalOpen(true), []);
  const closeModal = useCallback(() => setIsModalOpen(false), []);

  const applyLanguage = useCallback((nextLang: SupportedLanguage) => {
    setLanguage(nextLang);
    setIsModalOpen(false);
    try {
      window.localStorage.setItem(LANGUAGE_STORAGE_KEY, nextLang);
      document.documentElement.lang = nextLang;
    } catch {
      // Ignore storage failures in restricted contexts
    }
  }, []);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      languageOption: getLanguageOption(language),
      t: getTranslation(language),
      isModalOpen,
      openModal,
      closeModal,
      applyLanguage,
    }),
    [language, isModalOpen, openModal, closeModal, applyLanguage]
  );

  return (
    <LanguageContext.Provider value={value}>
      {children}
      <LanguageSelectorModal
        open={isModalOpen}
        currentLanguage={language}
        onClose={closeModal}
        onApply={applyLanguage}
      />
    </LanguageContext.Provider>
  );
}
