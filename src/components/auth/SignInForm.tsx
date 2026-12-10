"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signInAction, type AuthActionState } from "@/app/auth/actions";

const INITIAL_STATE: AuthActionState = { error: null };

export function SignInForm({ nextPath }: { nextPath: string }) {
  const [state, formAction, pending] = useActionState(signInAction, INITIAL_STATE);

  return (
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
          placeholder="you@example.com"
        />
      </div>

      <div className="auth-field">
        <label htmlFor="signin-password">Password</label>
        <input
          id="signin-password"
          name="password"
          type="password"
          autoComplete="current-password"
          minLength={8}
          required
        />
      </div>

      {state.error ? (
        <p className="auth-alert auth-alert-error" role="alert">
          {state.error}
        </p>
      ) : null}

      <button
        type="submit"
        className="smoke-action-link auth-submit"
        disabled={pending}
      >
        {pending ? "Signing in..." : "Sign in"}
      </button>

      <p className="auth-switch">
        New customer?{" "}
        <Link href={`/auth/sign-up?next=${encodeURIComponent(nextPath)}`}>
          Create an account
        </Link>
      </p>
    </form>
  );
}
