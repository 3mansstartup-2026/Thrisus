"use client";

import { useActionState } from "react";
import {
  signOutAction,
  updateProfileAction,
  type AuthActionState,
} from "@/app/auth/actions";

const INITIAL_STATE: AuthActionState = { error: null, message: null };

export function ProfileForm({
  email,
  initialDisplayName,
  initialPhone,
}: {
  email: string;
  initialDisplayName: string;
  initialPhone: string;
}) {
  const [state, formAction, pending] = useActionState(
    updateProfileAction,
    INITIAL_STATE
  );

  return (
    <div className="auth-stack">
      <form action={formAction} className="auth-form" noValidate>
        <div className="auth-field">
          <label htmlFor="profile-email">Account email</label>
          <input
            id="profile-email"
            type="email"
            value={email}
            readOnly
            aria-readonly="true"
          />
        </div>

        <div className="auth-field">
          <label htmlFor="profile-display-name">Display name</label>
          <input
            id="profile-display-name"
            name="displayName"
            type="text"
            autoComplete="name"
            defaultValue={initialDisplayName}
            maxLength={120}
            required
          />
        </div>

        <div className="auth-field">
          <label htmlFor="profile-phone">Phone (optional)</label>
          <input
            id="profile-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            inputMode="tel"
            defaultValue={initialPhone}
            placeholder="+919000000000"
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
          {pending ? "Saving..." : "Save profile"}
        </button>
      </form>

      <form action={signOutAction}>
        <button type="submit" className="auth-secondary-btn">
          Sign out
        </button>
      </form>
    </div>
  );
}
