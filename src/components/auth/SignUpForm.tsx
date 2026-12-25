"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { VerifyOtpPanel } from "@/components/auth/VerifyOtpPanel";
import { useLanguage } from "@/components/layout/LanguageContext";
import { EyeIcon, EyeOffIcon } from "@/components/ui/icons";
import {
  formatAuthOtpError,
  isSmsHookFailureMessage,
} from "@/lib/auth/otp-errors";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export function SignUpForm({ nextPath }: { nextPath: string }) {
  const { t } = useLanguage();
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [phoneDigits, setPhoneDigits] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [agreedTerms, setAgreedTerms] = useState(false);
  const [verifyChannel, setVerifyChannel] = useState<"phone" | "email">("phone");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [smsFallbackOffered, setSmsFallbackOffered] = useState(false);
  const [otpState, setOtpState] = useState<{
    channel: "phone" | "email";
    target: string;
    verifyType: "sms" | "signup";
  } | null>(null);

  if (otpState) {
    return (
      <VerifyOtpPanel
        channel={otpState.channel}
        target={otpState.target}
        verifyType={otpState.verifyType}
        nextPath={nextPath}
        onBack={() => setOtpState(null)}
      />
    );
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSmsFallbackOffered(false);

    const trimmedName = fullName.trim();
    const digits = phoneDigits.replace(/\D/g, "");
    const trimmedEmail = email.trim();

    if (trimmedName.length < 2) {
      setError(t.auth.errInvalidName);
      return;
    }
    if (digits.length !== 10) {
      setError(t.auth.errInvalidPhone);
      return;
    }
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setError(t.auth.errInvalidEmail);
      return;
    }
    if (password.length < 8) {
      setError(t.auth.errPasswordMin);
      return;
    }
    if (!agreedTerms) {
      setError(t.auth.errAgreeTerms);
      return;
    }

    if (!hasPublicSupabaseEnv()) {
      setError(t.auth.errNotConfigured);
      return;
    }

    const fullPhone = `+91${digits}`;
    setPending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const emailRedirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(nextPath)}`;
      const result =
        verifyChannel === "phone"
          ? await supabase.auth.signUp({
              phone: fullPhone,
              password,
              options: {
                data: {
                  full_name: trimmedName,
                  display_name: trimmedName,
                  email: trimmedEmail,
                },
              },
            })
          : await supabase.auth.signUp({
              email: trimmedEmail,
              password,
              options: {
                emailRedirectTo,
                data: {
                  full_name: trimmedName,
                  display_name: trimmedName,
                  phone: fullPhone,
                },
              },
            });

      if (result.error) {
        const isSmsHookErr =
          verifyChannel === "phone" && isSmsHookFailureMessage(result.error.message);
        setSmsFallbackOffered(isSmsHookErr);
        setError(
          formatAuthOtpError(
            result.error.message,
            "Unable to create your account."
          )
        );
        return;
      }

      if (result.data.session) {
        router.push(nextPath);
        router.refresh();
        return;
      }

      // Supabase returns empty identities (error: null, session: null) without sending
      // any email when signing up with an already-registered, confirmed account.
      if (
        Array.isArray(result.data.user?.identities) &&
        result.data.user.identities.length === 0
      ) {
        setError(t.auth.errEmailAlreadyExists);
        return;
      }

      setOtpState({
        channel: verifyChannel,
        target: verifyChannel === "phone" ? fullPhone : trimmedEmail,
        verifyType: verifyChannel === "phone" ? "sms" : "signup",
      });
    } catch {
      setError("Unable to create your account right now. Please try again.");
    } finally {
      setPending(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="auth-form" noValidate>
      <div className="auth-field">
        <label htmlFor="signup-name">{t.auth.fullNameLabel}</label>
        <input
          id="signup-name"
          name="displayName"
          type="text"
          autoComplete="name"
          maxLength={120}
          required
          value={fullName}
          onChange={(e) => setFullName(e.target.value)}
          placeholder="Ananya Iyer"
        />
      </div>

      <div className="auth-field">
        <label htmlFor="signup-phone">{t.auth.mobileLabel}</label>
        <div className="thrisus-phone-input-group">
          <span className="thrisus-phone-prefix" aria-hidden="true">
            +91
          </span>
          <input
            id="signup-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            maxLength={10}
            required
            value={phoneDigits}
            onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, "").slice(0, 10))}
            placeholder="98765 43210"
            data-testid="signup-phone-input"
          />
        </div>
      </div>

      <div className="auth-field">
        <label htmlFor="signup-email">{t.auth.emailLabel}</label>
        <input
          id="signup-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@example.com"
        />
      </div>

      <div className="auth-field">
        <label htmlFor="signup-password">{t.auth.passwordLabel}</label>
        <div className="thrisus-password-wrap">
          <input
            id="signup-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            minLength={8}
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <button
            type="button"
            className="thrisus-password-toggle"
            aria-label={showPassword ? t.auth.hidePassword : t.auth.showPassword}
            aria-pressed={showPassword}
            onClick={() => setShowPassword((prev) => !prev)}
          >
            {showPassword ? <EyeOffIcon /> : <EyeIcon />}
          </button>
        </div>
      </div>

      <fieldset className="thrisus-auth-channel-fieldset">
        <legend>{t.auth.verificationMethod}</legend>
        <div className="thrisus-auth-channel-grid">
          <label
            className={`thrisus-auth-channel-option${
              verifyChannel === "phone" ? " thrisus-auth-channel-option--active" : ""
            }`}
          >
            <input
              type="radio"
              name="verifyChannel"
              value="phone"
              checked={verifyChannel === "phone"}
              onChange={() => setVerifyChannel("phone")}
            />
            <span>{t.auth.verifyPhonePrimary}</span>
          </label>
          <label
            className={`thrisus-auth-channel-option${
              verifyChannel === "email" ? " thrisus-auth-channel-option--active" : ""
            }`}
          >
            <input
              type="radio"
              name="verifyChannel"
              value="email"
              checked={verifyChannel === "email"}
              onChange={() => setVerifyChannel("email")}
            />
            <span>{t.auth.verifyEmailOption}</span>
          </label>
        </div>
      </fieldset>

      <label className="thrisus-auth-terms">
        <input
          type="checkbox"
          required
          checked={agreedTerms}
          onChange={(e) => setAgreedTerms(e.target.checked)}
          data-testid="signup-terms-checkbox"
        />
        <span>
          {t.auth.agreeWith}{" "}
          <Link href="/policies/terms">{t.auth.termsLink}</Link> {t.auth.andText}{" "}
          <Link href="/policies/privacy">{t.auth.privacyLink}</Link>
        </span>
      </label>

      {error ? (
        <div className="auth-alert auth-alert-error" role="alert">
          <p style={{ margin: 0 }}>{error}</p>
          {smsFallbackOffered ? (
            <button
              type="button"
              className="thrisus-otp-panel__resend-btn"
              style={{ marginTop: "0.375rem", paddingInline: 0 }}
              onClick={() => {
                setVerifyChannel("email");
                setError(null);
                setSmsFallbackOffered(false);
              }}
              data-testid="signup-switch-email-otp"
            >
              {t.auth.switchToEmail}
            </button>
          ) : null}
        </div>
      ) : null}

      <button
        type="submit"
        className="smoke-action-link auth-submit"
        disabled={pending}
        data-testid="signup-submit-btn"
      >
        {pending ? t.auth.creatingAccount : t.auth.createAccountBtn}
      </button>

      <p className="auth-switch">
        {t.auth.alreadyAccount}{" "}
        <Link href={`/auth/sign-in?next=${encodeURIComponent(nextPath)}`}>
          {t.auth.signInLink}
        </Link>
      </p>
    </form>
  );
}
