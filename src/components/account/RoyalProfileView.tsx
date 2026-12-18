"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { signOutAction } from "@/app/auth/actions";
import {
  BagIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  HeartIcon,
  HomeIcon,
  ShieldCheckIcon,
  UserIcon,
} from "@/components/ui/icons";
import { hasPublicSupabaseEnv } from "@/lib/env.public";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

export interface RoyalProfileViewProps {
  initialName: string;
  initialPhone: string;
  email: string;
  initialCity: string;
  roleLabel: string;
  addressCount: number;
  wishlistCount: number;
  isForbidden?: boolean;
}

function getInitials(name: string, email: string): string {
  const source = name.trim() || email.split("@")[0] || "TH";
  const parts = source.split(/\s+/).filter(Boolean);
  const first = parts[0]?.[0] ?? "";
  const second = parts[1]?.[0] ?? "";
  if (first && second) {
    return `${first}${second}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

/**
 * Royal Profile screen featuring a soft Plum-to-Ivory header, circular monogram
 * avatar hero card with inline profile editor, and grouped e-commerce menu rows.
 */
export function RoyalProfileView({
  initialName,
  initialPhone,
  email,
  initialCity,
  roleLabel,
  addressCount,
  wishlistCount,
  isForbidden = false,
}: RoyalProfileViewProps) {
  const [displayName, setDisplayName] = useState(initialName);
  const [phone, setPhone] = useState(initialPhone);
  const [city, setCity] = useState(initialCity);
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [profileSaving, setProfileSaving] = useState(false);
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  const initials = getInitials(displayName, email);
  const subtitleParts = [phone.trim(), email.trim()].filter(Boolean);

  const handleSaveProfile = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);

    if (displayName.trim().length < 2) {
      setFeedback({ type: "error", text: "Please enter a valid full name." });
      return;
    }

    if (!hasPublicSupabaseEnv()) {
      setFeedback({
        type: "error",
        text: "Authentication service is not configured in this environment.",
      });
      return;
    }

    setProfileSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({
        data: {
          full_name: displayName.trim(),
          display_name: displayName.trim(),
          phone: phone.trim(),
          default_city: city.trim(),
        },
      });
      if (error) {
        setFeedback({ type: "error", text: error.message || "Unable to update profile." });
        return;
      }
      setIsEditingProfile(false);
      setFeedback({ type: "success", text: "Profile details updated." });
    } catch {
      setFeedback({ type: "error", text: "Unable to update profile right now." });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleChangePassword = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback(null);

    if (newPassword.length < 8) {
      setFeedback({
        type: "error",
        text: "New password must be at least 8 characters.",
      });
      return;
    }
    if (newPassword !== confirmPassword) {
      setFeedback({ type: "error", text: "Passwords do not match." });
      return;
    }

    if (!hasPublicSupabaseEnv()) {
      setFeedback({
        type: "error",
        text: "Authentication service is not configured in this environment.",
      });
      return;
    }

    setPasswordSaving(true);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        setFeedback({ type: "error", text: error.message || "Unable to update password." });
        return;
      }
      setNewPassword("");
      setConfirmPassword("");
      setIsChangingPassword(false);
      setFeedback({ type: "success", text: "Password updated successfully." });
    } catch {
      setFeedback({ type: "error", text: "Unable to update password right now." });
    } finally {
      setPasswordSaving(false);
    }
  };

  return (
    <div className="thrisus-profile-shell">
      <div className="thrisus-profile-topbar">
        <Link
          href="/"
          className="thrisus-profile-topbar__back"
          aria-label="Back to storefront home"
        >
          <ChevronLeftIcon width={18} height={18} />
        </Link>
        <h1 id="account-heading" className="thrisus-profile-topbar__title">
          Profile
        </h1>
        <span className="smoke-badge" data-testid="account-role-badge">
          {roleLabel}
        </span>
      </div>

      {isForbidden ? (
        <p className="auth-alert auth-alert-error" role="alert">
          You do not have permission to access that staff area.
        </p>
      ) : null}

      {feedback ? (
        <p
          className={`auth-alert ${
            feedback.type === "error" ? "auth-alert-error" : "auth-alert-success"
          }`}
          role={feedback.type === "error" ? "alert" : "status"}
        >
          {feedback.text}
        </p>
      ) : null}

      <section className="thrisus-profile-hero-card" aria-label="Customer profile summary">
        <div className="thrisus-profile-avatar" aria-hidden="true">
          <span>{initials}</span>
        </div>
        <h2 className="thrisus-profile-hero-card__name">
          {displayName.trim() || "THRISHU’S Member"}
        </h2>
        <p className="thrisus-profile-hero-card__sub">
          {subtitleParts.join(" · ") || "THRISHU’S ORNAMENTS Member"}
        </p>
        {city.trim() ? (
          <p className="thrisus-profile-hero-card__city">{city.trim()}</p>
        ) : null}

        <button
          type="button"
          className="thrisus-profile-edit-btn"
          aria-expanded={isEditingProfile}
          onClick={() => {
            setIsEditingProfile((prev) => !prev);
            setIsChangingPassword(false);
            setFeedback(null);
          }}
          data-testid="profile-edit-toggle"
        >
          {isEditingProfile ? "Close Editor" : "Edit Profile"}
        </button>

        {isEditingProfile ? (
          <form onSubmit={handleSaveProfile} className="auth-form thrisus-profile-inline-form">
            <div className="auth-field">
              <label htmlFor="profile-edit-name">Full Name</label>
              <input
                id="profile-edit-name"
                type="text"
                required
                maxLength={120}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
              />
            </div>

            <div className="auth-field">
              <label htmlFor="profile-edit-phone">Phone Number</label>
              <input
                id="profile-edit-phone"
                type="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="+91 98765 43210"
              />
            </div>

            <div className="auth-field">
              <label htmlFor="profile-edit-city">Default City</label>
              <input
                id="profile-edit-city"
                type="text"
                maxLength={80}
                value={city}
                onChange={(e) => setCity(e.target.value)}
                placeholder="Chennai"
              />
            </div>

            <button
              type="submit"
              className="smoke-action-link auth-submit"
              disabled={profileSaving}
            >
              {profileSaving ? "Saving..." : "Save Profile"}
            </button>
          </form>
        ) : null}
      </section>

      <section className="thrisus-profile-group" aria-label="Orders and shopping">
        <h2 className="thrisus-profile-group__heading">Orders &amp; Shopping</h2>
        <div className="thrisus-profile-menu">
          <Link href="/account/orders" className="thrisus-profile-menu__row">
            <span className="thrisus-profile-menu__icon" aria-hidden="true">
              <ShieldCheckIcon width={18} height={18} />
            </span>
            <span className="thrisus-profile-menu__text">
              <strong>My Orders &amp; Tracking</strong>
              <span>Follow dispatch &amp; velvet-box delivery</span>
            </span>
            <ChevronRightIcon width={18} height={18} className="thrisus-profile-menu__chev" />
          </Link>

          <Link href="/account/addresses" className="thrisus-profile-menu__row">
            <span className="thrisus-profile-menu__icon" aria-hidden="true">
              <HomeIcon width={18} height={18} />
            </span>
            <span className="thrisus-profile-menu__text">
              <strong>Saved Delivery Addresses</strong>
              <span>
                {addressCount === 0
                  ? "Add a delivery address"
                  : `${addressCount} saved ${addressCount === 1 ? "address" : "addresses"}`}
              </span>
            </span>
            <ChevronRightIcon width={18} height={18} className="thrisus-profile-menu__chev" />
          </Link>

          <Link href="/wishlist" className="thrisus-profile-menu__row">
            <span className="thrisus-profile-menu__icon" aria-hidden="true">
              <HeartIcon width={18} height={18} />
            </span>
            <span className="thrisus-profile-menu__text">
              <strong>My Wishlist</strong>
              <span>
                {wishlistCount === 0
                  ? "No saved pieces yet"
                  : `${wishlistCount} saved ${wishlistCount === 1 ? "piece" : "pieces"}`}
              </span>
            </span>
            <ChevronRightIcon width={18} height={18} className="thrisus-profile-menu__chev" />
          </Link>

          <Link href="/cart" className="thrisus-profile-menu__row">
            <span className="thrisus-profile-menu__icon" aria-hidden="true">
              <BagIcon width={18} height={18} />
            </span>
            <span className="thrisus-profile-menu__text">
              <strong>Shopping Bag</strong>
              <span>Review items &amp; checkout</span>
            </span>
            <ChevronRightIcon width={18} height={18} className="thrisus-profile-menu__chev" />
          </Link>
        </div>
      </section>

      <section className="thrisus-profile-group" aria-label="Account and security">
        <h2 className="thrisus-profile-group__heading">Account &amp; Security</h2>
        <div className="thrisus-profile-menu">
          <button
            type="button"
            className="thrisus-profile-menu__row"
            onClick={() => {
              setIsEditingProfile(true);
              setIsChangingPassword(false);
              setFeedback(null);
            }}
          >
            <span className="thrisus-profile-menu__icon" aria-hidden="true">
              <UserIcon width={18} height={18} />
            </span>
            <span className="thrisus-profile-menu__text">
              <strong>Personal Details</strong>
              <span>Update name, mobile, or default city</span>
            </span>
            <ChevronRightIcon width={18} height={18} className="thrisus-profile-menu__chev" />
          </button>

          <button
            type="button"
            className="thrisus-profile-menu__row"
            aria-expanded={isChangingPassword}
            onClick={() => {
              setIsChangingPassword((prev) => !prev);
              setIsEditingProfile(false);
              setFeedback(null);
            }}
            data-testid="profile-change-password-toggle"
          >
            <span className="thrisus-profile-menu__icon" aria-hidden="true">
              <ShieldCheckIcon width={18} height={18} />
            </span>
            <span className="thrisus-profile-menu__text">
              <strong>Change Password</strong>
              <span>Keep your Royal Member account secure</span>
            </span>
            <ChevronRightIcon width={18} height={18} className="thrisus-profile-menu__chev" />
          </button>

          {isChangingPassword ? (
            <form
              onSubmit={handleChangePassword}
              className="auth-form thrisus-profile-inline-password"
            >
              <div className="auth-field">
                <label htmlFor="profile-new-password">New Password</label>
                <div className="thrisus-password-wrap">
                  <input
                    id="profile-new-password"
                    type={showPassword ? "text" : "password"}
                    minLength={8}
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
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

              <div className="auth-field">
                <label htmlFor="profile-confirm-password">Confirm Password</label>
                <input
                  id="profile-confirm-password"
                  type={showPassword ? "text" : "password"}
                  minLength={8}
                  required
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
              </div>

              <button
                type="submit"
                className="smoke-action-link auth-submit"
                disabled={passwordSaving}
              >
                {passwordSaving ? "Updating..." : "Update Password"}
              </button>
            </form>
          ) : null}

          <form action={signOutAction}>
            <button
              type="submit"
              className="thrisus-profile-menu__row thrisus-profile-menu__row--danger"
            >
              <span className="thrisus-profile-menu__icon" aria-hidden="true">
                <ChevronLeftIcon width={18} height={18} />
              </span>
              <span className="thrisus-profile-menu__text">
                <strong>Sign Out</strong>
                <span>Log out from this device</span>
              </span>
              <ChevronRightIcon width={18} height={18} className="thrisus-profile-menu__chev" />
            </button>
          </form>
        </div>
      </section>
    </div>
  );
}
