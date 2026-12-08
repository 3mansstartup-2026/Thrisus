"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signUpAction, type AuthActionState } from "@/app/auth/actions";

const INITIAL_STATE: AuthActionState = { error: null, message: null };

export function SignUpForm({ nextPath }: { nextPath: string }) {
  const [state, formAction, pending] = useActionState(signUpAction, INITIAL_STATE);

  return (
    <form action={formAction} className="auth-form" noValidate>
      <input type="hidden" name="next" value={nextPath} />

      <div className="auth-field">
        <label htmlFor="signup-name">Full name</label>
        <input
          id="signup-name"
          name="displayName"
          type="text"
          autoComplete="name"
          maxLength={120}
          required
          placeholder="Your name"
        />
      </div>

      <div className="auth-field">
        <label htmlFor="signup-email">Email</label>
        <input
          id="signup-email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          placeholder="you@example.com"
        />
      </div>

      <div className="auth-field">
        <label htmlFor="signup-password">Password</label>
        <input
          id="signup-password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          required
        />
      </div>

      {state.error ? (
        <p className="auth-alert auth-alert-error" role="alert">
          {state.error}
        </p>
      ) : null}

      {state.message ? (
        <p className="auth-alert auth-alert-success" role="status">
          {state.message}
        </p>
      ) : null}

      <button
        type="submit"
        className="smoke-action-link auth-submit"
        disabled={pending}
      >
        {pending ? "Creating account..." : "Create account"}
      </button>

      <p className="auth-switch">
        Already have an account?{" "}
        <Link href={`/auth/sign-in?next=${encodeURIComponent(nextPath)}`}>
          Sign in
        </Link>
      </p>
    </form>
  );
}
