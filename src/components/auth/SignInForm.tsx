"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { signInAction, type AuthActionState } from "@/app/auth/actions";
import { VerifyOtpPanel } from "@/components/auth/VerifyOtpPanel";
import { EyeIcon, EyeOffIcon } from "@/components/ui/icons";
import { formatAuthOtpError } from "@/lib/auth/otp-errors";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const INITIAL_STATE: AuthActionState = { error: null };

export function SignInForm({ nextPath }: { nextPath: string }) {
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
      setClientError("Enter a valid 10-digit Indian mobile number.");
      return;
    }

    if (!hasPublicSupabaseEnv()) {
      setClientError("Authentication service is not configured in this environment.");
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
      setClientError("Enter your email address first to receive an Email OTP.");
      return;
    }

    if (!hasPublicSupabaseEnv()) {
      setClientError("Authentication service is not configured in this environment.");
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
      setClientError("Enter your email address above to receive a password reset link.");
      return;
    }

    if (!hasPublicSupabaseEnv()) {
      setClientError("Authentication service is not configured in this environment.");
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
      setClientMessage("Password reset link sent to your email address.");
    } catch {
      setClientError("Unable to send password reset email right now.");
    } finally {
      setResetPending(false);
    }
  };

  const phoneSection = (
    <div className="auth-form thrisus-auth-phone-form">
      <div className="auth-field">
        <label htmlFor="signin-phone">Mobile Number (+91)</label>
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
        {otpPending ? "Sending OTP..." : "Send Phone OTP"}
      </button>
    </div>
  );

  const emailSection = (
    <form action={formAction} className="auth-form" noValidate>
      <input type="hidden" name="next" value={nextPath} />

      <div className="auth-field">
        <label htmlFor="signin-email">Email</label>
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
          <label htmlFor="signin-password">Password</label>
          <button
            type="button"
            className="thrisus-auth-inline-link"
            onClick={handleForgotPassword}
            disabled={resetPending}
          >
            {resetPending ? "Sending..." : "Forgot Password?"}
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
            aria-label={showPassword ? "Hide password" : "Show password"}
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
          {pending ? "Signing in..." : "Sign in"}
        </button>

        <button
          type="button"
          className="auth-secondary-btn thrisus-auth-otp-secondary"
          disabled={otpPending}
          onClick={handleSendEmailOtp}
          data-testid="signin-send-email-otp"
        >
          {otpPending ? "Sending OTP..." : "Sign in with Email OTP"}
        </button>
      </div>
    </form>
  );

  return (
    <div className="thrisus-auth-stack">
      <div
        className="thrisus-auth-switcher"
        role="tablist"
        aria-label="Sign-in method"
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
          Phone OTP (+91)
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
          Email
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
            <span>or sign in with email</span>
          </div>
          {emailSection}
        </>
      ) : (
        <>
          {emailSection}
          <div className="thrisus-auth-divider" aria-hidden="true">
            <span>or use quick phone OTP</span>
          </div>
          {phoneSection}
        </>
      )}

      <p className="auth-switch">
        New customer?{" "}
        <Link href={`/auth/sign-up?next=${encodeURIComponent(nextPath)}`}>
          Create an account
        </Link>
      </p>
    </div>
  );
}
