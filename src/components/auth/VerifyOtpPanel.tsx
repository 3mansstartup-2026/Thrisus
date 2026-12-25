"use client";

import { useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { useLanguage } from "@/components/layout/LanguageContext";
import { ChevronLeftIcon } from "@/components/ui/icons";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface VerifyOtpPanelProps {
  channel: "phone" | "email";
  target: string;
  verifyType: "sms" | "email" | "signup";
  nextPath: string;
  onBack: () => void;
}

const OTP_LENGTH = 6;

function formatTargetDisplay(channel: "phone" | "email", target: string): string {
  if (channel === "phone" && target.startsWith("+91") && target.length === 13) {
    return `+91 ${target.slice(3, 8)} ${target.slice(8)}`;
  }
  return target;
}

/**
 * Unified 6-digit numeric OTP verification screen used for both Phone (+91)
 * and Email OTP flows in sign-in and account registration.
 */
export function VerifyOtpPanel({
  channel,
  target,
  verifyType,
  nextPath,
  onBack,
}: VerifyOtpPanelProps) {
  const { t } = useLanguage();
  const router = useRouter();
  const [digits, setDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(""));
  const [pending, setPending] = useState(false);
  const [resending, setResending] = useState(false);
  const [secondsLeft, setSecondsLeft] = useState(30);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  const handleDigitChange = (index: number, rawValue: string) => {
    const cleaned = rawValue.replace(/\D/g, "");
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = "";
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      const next = [...digits];
      for (let offset = 0; offset < cleaned.length && index + offset < OTP_LENGTH; offset += 1) {
        next[index + offset] = cleaned[offset] ?? "";
      }
      setDigits(next);
      const focusIdx = Math.min(OTP_LENGTH - 1, index + cleaned.length);
      inputRefs.current[focusIdx]?.focus();
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Backspace" && !digits[index] && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowLeft" && index > 0) {
      event.preventDefault();
      inputRefs.current[index - 1]?.focus();
    } else if (event.key === "ArrowRight" && index < OTP_LENGTH - 1) {
      event.preventDefault();
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (event: ClipboardEvent<HTMLInputElement>) => {
    const pasted = event.clipboardData.getData("text").replace(/\D/g, "").slice(0, OTP_LENGTH);
    if (!pasted) return;
    event.preventDefault();
    const next = Array(OTP_LENGTH).fill("");
    for (let i = 0; i < pasted.length; i += 1) {
      next[i] = pasted[i] ?? "";
    }
    setDigits(next);
    const focusIdx = Math.min(OTP_LENGTH - 1, pasted.length - 1);
    inputRefs.current[Math.max(0, focusIdx)]?.focus();
  };

  const handleVerify = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setInfo(null);

    const token = digits.join("");
    if (token.length !== OTP_LENGTH) {
      setError(t.auth.errOtpLength);
      return;
    }

    if (!hasPublicSupabaseEnv()) {
      setError(t.auth.errNotConfigured);
      return;
    }

    setPending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const result =
        channel === "phone"
          ? await supabase.auth.verifyOtp({
              phone: target,
              token,
              type: "sms",
            })
          : await supabase.auth.verifyOtp({
              email: target,
              token,
              type: verifyType === "signup" ? "signup" : "email",
            });

      if (result.error) {
        setError(result.error.message || "Invalid or expired verification code.");
        return;
      }

      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Unable to verify OTP right now. Please try again.");
    } finally {
      setPending(false);
    }
  };

  const handleResend = async () => {
    if (secondsLeft > 0 || resending) return;
    setError(null);
    setInfo(null);

    if (!hasPublicSupabaseEnv()) {
      setError("Authentication service is not configured in this environment.");
      return;
    }

    setResending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const result =
        verifyType === "signup"
          ? channel === "phone"
            ? await supabase.auth.resend({ type: "sms", phone: target })
            : await supabase.auth.resend({ type: "signup", email: target })
          : channel === "phone"
            ? await supabase.auth.signInWithOtp({ phone: target })
            : await supabase.auth.signInWithOtp({ email: target });

      if (result.error) {
        setError(result.error.message || "Unable to resend verification code.");
        return;
      }

      setSecondsLeft(30);
      setInfo(t.auth.msgOtpResent);
    } catch {
      setError("Unable to resend verification code right now.");
    } finally {
      setResending(false);
    }
  };

  return (
    <div className="thrisus-otp-panel" data-testid="auth-verify-otp-panel">
      <div className="thrisus-otp-panel__top">
        <button
          type="button"
          className="thrisus-otp-panel__back"
          aria-label={t.auth.editContactLabel}
          onClick={onBack}
          data-testid="auth-otp-back"
        >
          <ChevronLeftIcon width={18} height={18} />
        </button>
        <div>
          <h2 className="thrisus-otp-panel__title">{t.auth.verifyCodeTitle}</h2>
          <p className="thrisus-otp-panel__subtitle">
            {t.auth.verifyCodeSubtitle}{" "}
            <strong>{formatTargetDisplay(channel, target)}</strong>
          </p>
        </div>
      </div>

      {channel === "email" && verifyType === "signup" ? (
        <p className="thrisus-catalog-notice" role="note" data-testid="auth-email-link-hint">
          {t.auth.emailLinkHint}
        </p>
      ) : null}

      <form onSubmit={handleVerify} className="auth-form" noValidate>
        <div
          className="thrisus-otp-boxes"
          role="group"
          aria-label="6-digit verification code"
        >
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              pattern="[0-9]*"
              autoComplete={index === 0 ? "one-time-code" : "off"}
              maxLength={1}
              value={digit}
              aria-label={`OTP digit ${index + 1}`}
              className="thrisus-otp-box"
              onChange={(e) => handleDigitChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
            />
          ))}
        </div>

        {error ? (
          <p className="auth-alert auth-alert-error" role="alert">
            {error}
          </p>
        ) : null}

        {info ? (
          <p className="auth-alert auth-alert-success" role="status">
            {info}
          </p>
        ) : null}

        <button
          type="submit"
          className="smoke-action-link auth-submit"
          disabled={pending}
          data-testid="auth-otp-verify-btn"
        >
          {pending ? t.auth.verifying : t.auth.verifyBtn}
        </button>
      </form>

      <div className="thrisus-otp-panel__resend">
        <span>{t.auth.didntReceiveOtp}</span>
        <button
          type="button"
          className="thrisus-otp-panel__resend-btn"
          disabled={secondsLeft > 0 || resending}
          onClick={handleResend}
          data-testid="auth-otp-resend-btn"
        >
          {resending
            ? t.auth.sending
            : secondsLeft > 0
              ? `${t.auth.resendCode} (${secondsLeft}s)`
              : t.auth.resendCode}
        </button>
      </div>
    </div>
  );
}
