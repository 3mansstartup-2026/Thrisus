"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signInAction, type AuthActionState } from "@/app/auth/actions";
import { VerifyOtpPanel } from "@/components/auth/VerifyOtpPanel";
import { useLanguage } from "@/components/layout/LanguageContext";
import { EyeIcon, EyeOffIcon } from "@/components/ui/icons";
import { formatAuthOtpError } from "@/lib/auth/otp-errors";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const INITIAL_STATE: AuthActionState = { error: null };

export function SignInForm({ nextPath }: { nextPath: string }) {
  const { t } = useLanguage();
  const [state, formAction, pending] = useActionState(signInAction, INITIAL_STATE);
  const [channelTab, setChannelTab] = useState<"phone" | "email">("phone");
  const [phoneDigits, setPhoneDigits] = useState("");
  const [emailValue, setEmailValue] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [otpPending, setOtpPending] = useState(false);
  const [resetPending, setResetPending] = useState(false);
  const [clientError, setClientError] = useState<string | null>(null);
  const [clientMessage, setClientMessage] = useState<string | null>(null);
  const [otpState, setOtpState] = useState<{
    channel: "phone" | "email";
    target: string;
    verifyType: "sms" | "email";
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

  const handleSendPhoneOtp = async () => {
    setClientError(null);
    setClientMessage(null);

    const digits = phoneDigits.replace(/\D/g, "");
    if (digits.length !== 10) {
      setClientError(t.auth.errInvalidPhone);
      return;
    }

    if (!hasPublicSupabaseEnv()) {
      setClientError(t.auth.errNotConfigured);
      return;
    }

    const fullPhone = `+91${digits}`;
    setOtpPending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOtp({ phone: fullPhone });
      if (error) {
        setClientError(
          formatAuthOtpError(error.message, "Unable to send phone OTP.")
        );
        return;
      }
      setOtpState({
        channel: "phone",
        target: fullPhone,
        verifyType: "sms",
      });
    } catch {
      setClientError("Unable to send phone OTP right now.");
    } finally {
      setOtpPending(false);
    }
  };

  const handleSendEmailOtp = async () => {
    setClientError(null);
    setClientMessage(null);

    const trimmedEmail = emailValue.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setClientError(t.auth.errEnterEmailOtp);
      return;
    }

    if (!hasPublicSupabaseEnv()) {
      setClientError(t.auth.errNotConfigured);
      return;
    }

    setOtpPending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signInWithOtp({ email: trimmedEmail });
      if (error) {
        setClientError(error.message || "Unable to send email OTP.");
        return;
      }
      setOtpState({
        channel: "email",
        target: trimmedEmail,
        verifyType: "email",
      });
    } catch {
      setClientError("Unable to send email OTP right now.");
    } finally {
      setOtpPending(false);
    }
  };

  const handleForgotPassword = async () => {
    setClientError(null);
    setClientMessage(null);

    const trimmedEmail = emailValue.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setClientError(t.auth.errEnterEmailReset);
      return;
    }

    if (!hasPublicSupabaseEnv()) {
      setClientError(t.auth.errNotConfigured);
      return;
    }

    setResetPending(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent("/account")}`;
      const { error } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
        redirectTo,
      });
      if (error) {
        setClientError(error.message || "Unable to send password reset email.");
        return;
      }
      setClientMessage(t.auth.msgResetSent);
    } catch {
      setClientError("Unable to send password reset email right now.");
    } finally {
      setResetPending(false);
    }
  };

  const phoneSection = (
    <div className="auth-form thrisus-auth-phone-form">
      <div className="auth-field">
        <label htmlFor="signin-phone">{t.auth.mobileLabel}</label>
        <div className="thrisus-phone-input-group">
          <span className="thrisus-phone-prefix" aria-hidden="true">
            +91
          </span>
          <input
            id="signin-phone"
            name="phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel-national"
            maxLength={10}
            value={phoneDigits}
            onChange={(e) => setPhoneDigits(e.target.value.replace(/\D/g, "").slice(0, 10))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void handleSendPhoneOtp();
              }
            }}
            placeholder="98765 43210"
            data-testid="signin-phone-input"
          />
        </div>
      </div>

      <button
        type="button"
        className="smoke-action-link auth-submit"
        disabled={otpPending}
        onClick={() => void handleSendPhoneOtp()}
        data-testid="signin-send-phone-otp"
      >
        {otpPending ? t.auth.sendingOtp : t.auth.sendPhoneOtp}
      </button>
    </div>
  );

  const emailSection = (
    <form action={formAction} className="auth-form" noValidate>
      <input type="hidden" name="next" value={nextPath} />

      <div className="auth-field">
        <label htmlFor="signin-email">{t.auth.emailLabel}</label>
        <input
          id="signin-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          value={emailValue}
          onChange={(e) => setEmailValue(e.target.value)}
          placeholder="you@example.com"
        />
      </div>

      <div className="auth-field">
        <div className="thrisus-auth-label-row">
          <label htmlFor="signin-password">{t.auth.passwordLabel}</label>
          <button
            type="button"
            className="thrisus-auth-inline-link"
            onClick={handleForgotPassword}
            disabled={resetPending}
          >
            {resetPending ? t.auth.sending : t.auth.forgotPassword}
          </button>
        </div>
        <div className="thrisus-password-wrap">
          <input
            id="signin-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            minLength={8}
            required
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

      {state.error ? (
        <p className="auth-alert auth-alert-error" role="alert">
          {state.error}
        </p>
      ) : null}

      <div className="thrisus-auth-actions-stack">
        <button
          type="submit"
          className="smoke-action-link auth-submit"
          disabled={pending}
        >
          {pending ? t.auth.signingIn : t.auth.signInBtn}
        </button>

        <button
          type="button"
          className="auth-secondary-btn thrisus-auth-otp-secondary"
          disabled={otpPending}
          onClick={handleSendEmailOtp}
          data-testid="signin-send-email-otp"
        >
          {otpPending ? t.auth.sendingOtp : t.auth.signInEmailOtp}
        </button>
      </div>
    </form>
  );

  return (
    <div className="thrisus-auth-stack">
      <div
        className="thrisus-auth-switcher"
        role="tablist"
        aria-label={t.auth.signInMethodLabel}
      >
        <button
          type="button"
          role="tab"
          aria-selected={channelTab === "phone"}
          className={`thrisus-auth-switcher__btn${
            channelTab === "phone" ? " thrisus-auth-switcher__btn--active" : ""
          }`}
          onClick={() => {
            setChannelTab("phone");
            setClientError(null);
            setClientMessage(null);
          }}
        >
          {t.auth.phoneOtpTab}
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={channelTab === "email"}
          className={`thrisus-auth-switcher__btn${
            channelTab === "email" ? " thrisus-auth-switcher__btn--active" : ""
          }`}
          onClick={() => {
            setChannelTab("email");
            setClientError(null);
            setClientMessage(null);
          }}
        >
          {t.auth.emailTab}
        </button>
      </div>

      {clientError ? (
        <p className="auth-alert auth-alert-error" role="alert">
          {clientError}
        </p>
      ) : null}

      {clientMessage ? (
        <p className="auth-alert auth-alert-success" role="status">
          {clientMessage}
        </p>
      ) : null}

      {channelTab === "phone" ? (
        <>
          {phoneSection}
          <div className="thrisus-auth-divider" aria-hidden="true">
            <span>{t.auth.orSignInEmail}</span>
          </div>
          {emailSection}
        </>
      ) : (
        <>
          {emailSection}
          <div className="thrisus-auth-divider" aria-hidden="true">
            <span>{t.auth.orUsePhoneOtp}</span>
          </div>
          {phoneSection}
        </>
      )}

      <p className="auth-switch">
        {t.auth.newCustomer}{" "}
        <Link href={`/auth/sign-up?next=${encodeURIComponent(nextPath)}`}>
          {t.auth.createAccountLink}
        </Link>
      </p>
    </div>
  );
}
