"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { IconButton } from "@/components/ui/IconButton";
import { CloseIcon, SearchIcon, SparkleIcon } from "@/components/ui/icons";
import { SEARCH_SUGGESTIONS } from "@/components/layout/navigation-data";
import { useDialogFocusTrap } from "@/components/layout/useDialogFocusTrap";

export interface SearchDrawerProps {
  open: boolean;
  onClose: () => void;
}

interface BrowserSpeechRecognitionResultEvent {
  results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal?: boolean }>;
}

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: BrowserSpeechRecognitionResultEvent) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

const emptySubscribe = () => () => {};

/**
 * Accessible slide-down search trigger overlay for mobile and desktop viewports.
 * Navigates to `/search?q=...` using safe URL encoding without raw SQL/query interpolation.
 */
export function SearchDrawer({ open, onClose }: SearchDrawerProps) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const voiceSupported = useSyncExternalStore(
    emptySubscribe,
    () => getSpeechRecognitionCtor() !== null,
    () => false
  );
  const [isListening, setIsListening] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);

  useDialogFocusTrap(open, containerRef, inputRef, onClose);

  useEffect(() => {
    if (open) {
      // Warm /search route while user types so pressing Enter feels instant.
      router.prefetch("/search");
    } else if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
  }, [open, router]);

  if (!open) {
    return null;
  }

  const navigateWithQuery = (rawQuery: string) => {
    const trimmed = rawQuery.trim();
    onClose();
    if (trimmed.length > 0) {
      router.push(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      router.push("/search");
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    navigateWithQuery(query);
  };

  const handleToggleVoice = () => {
    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) return;
    const recognition = new Ctor();
    recognition.lang = "en-IN";
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const lastIdx = event.results.length - 1;
      const result = event.results[lastIdx];
      const transcript = result?.[0]?.transcript ?? "";
      if (transcript) {
        setQuery(transcript);
      }
      if (result?.isFinal && transcript.trim().length > 0) {
        setIsListening(false);
        navigateWithQuery(transcript);
      }
    };
    recognition.onerror = () => setIsListening(false);
    recognition.onend = () => setIsListening(false);
    recognitionRef.current = recognition;
    setIsListening(true);
    recognition.start();
  };

  return (
    <>
      <div
        className="thrisus-backdrop"
        aria-hidden="true"
        onClick={onClose}
        data-testid="search-drawer-backdrop"
      />
      <div
        ref={containerRef}
        id="thrisus-search-drawer"
        className="thrisus-search-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="search-drawer-title"
        data-testid="search-drawer"
      >
        <Container>
          <div className="thrisus-search-drawer__header">
            <h2 id="search-drawer-title" className="thrisus-search-drawer__title">
              Search THRISHU’S Ornaments
            </h2>
            <IconButton
              aria-label="Close search"
              className="thrisus-search-drawer__close"
              onClick={onClose}
              data-testid="search-drawer-close"
            >
              <CloseIcon />
            </IconButton>
          </div>

          <form
            className="thrisus-search-drawer__form"
            onSubmit={handleSubmit}
            role="search"
            aria-label="Catalog search"
          >
            <div className="thrisus-search-drawer__input-wrap">
              <span className="thrisus-search-drawer__input-icon" aria-hidden="true">
                <SearchIcon width={18} height={18} />
              </span>
              <label htmlFor="thrisus-search-input" className="thrisus-sr-only">
                Search necklaces, bridal sets, earrings, or bangles
              </label>
              <input
                ref={inputRef}
                id="thrisus-search-input"
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search chokers, kundan, bangles..."
                className="thrisus-search-drawer__input"
              />
              {query.length > 0 ? (
                <IconButton
                  aria-label="Clear search text"
                  className="thrisus-search-drawer__clear"
                  onClick={() => {
                    setQuery("");
                    inputRef.current?.focus();
                  }}
                >
                  <CloseIcon />
                </IconButton>
              ) : null}
              {voiceSupported ? (
                <button
                  type="button"
                  aria-label={isListening ? "Stop voice search" : "Search by voice"}
                  aria-pressed={isListening}
                  className={`thrisus-search-drawer__voice${
                    isListening ? " thrisus-search-drawer__voice--active" : ""
                  }`}
                  onClick={handleToggleVoice}
                  data-testid="search-voice-trigger"
                >
                  🎙
                </button>
              ) : null}
            </div>

            {isListening ? (
              <p className="thrisus-search-drawer__voice-hint" data-testid="search-voice-hint">
                Listening… Try saying: Bridal kundan choker
              </p>
            ) : null}

            <Button
              type="submit"
              variant="primary"
              className="thrisus-search-drawer__submit"
            >
              Search Adornments
            </Button>
          </form>

          <div className="thrisus-search-drawer__popular">
            <p className="thrisus-search-drawer__popular-label">Popular Searches</p>
            <div className="thrisus-search-drawer__chips" aria-label="Popular searches">
              {SEARCH_SUGGESTIONS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className="thrisus-chip-link"
                  onClick={onClose}
                >
                  <SparkleIcon
                    width={14}
                    height={14}
                    className="thrisus-chip-link__icon"
                  />
                  <span>{item.label}</span>
                </Link>
              ))}
            </div>
          </div>
        </Container>
      </div>
    </>
  );
}
