"use client";

import Link from "next/link";
import { useActionState, useState, useTransition } from "react";
import {
  deleteAddressAction,
  saveAddressAction,
  setDefaultAddressAction,
  type AccountActionResult,
} from "@/app/account/actions";
import type { CustomerAddressDTO } from "@/lib/customer/types";

const INITIAL_RESULT: AccountActionResult = {
  ok: true,
  error: null,
  message: null,
};

export function AddressBookClient({
  initialAddresses,
}: {
  initialAddresses: CustomerAddressDTO[];
}) {
  const [editing, setEditing] = useState<CustomerAddressDTO | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [feedback, setFeedback] = useState<AccountActionResult | null>(null);
  const [isMutating, startTransition] = useTransition();

  const [state, formAction, pending] = useActionState(
    async (prev: AccountActionResult, formData: FormData) => {
      const result = await saveAddressAction(prev, formData);
      if (result.ok) {
        setEditing(null);
        setFormKey((k) => k + 1);
      }
      return result;
    },
    INITIAL_RESULT
  );

  const activeError = state.error ?? feedback?.error ?? null;
  const activeMessage = state.message ?? feedback?.message ?? null;
  const sessionExpired = Boolean(state.sessionExpired || feedback?.sessionExpired);

  const handleDelete = (addressId: string) => {
    startTransition(async () => {
      const result = await deleteAddressAction(addressId);
      setFeedback(result);
      if (editing?.id === addressId && result.ok) {
        setEditing(null);
        setFormKey((k) => k + 1);
      }
    });
  };

  const handleSetDefault = (addressId: string) => {
    startTransition(async () => {
      const result = await setDefaultAddressAction(addressId);
      setFeedback(result);
    });
  };

  return (
    <div className="thrisus-account-grid">
      <section className="auth-card" aria-labelledby="address-form-heading">
        <div className="thrisus-account-card__head">
          <h2 id="address-form-heading">
            {editing ? "Edit delivery address" : "Add a delivery address"}
          </h2>
          {editing ? (
            <button
              type="button"
              className="thrisus-link-btn"
              onClick={() => {
                setEditing(null);
                setFormKey((k) => k + 1);
              }}
            >
              Cancel edit
            </button>
          ) : null}
        </div>

        <form
          key={`${editing?.id ?? "new"}-${formKey}`}
          action={formAction}
          className="auth-form"
          noValidate
        >
          {editing ? (
            <input type="hidden" name="addressId" value={editing.id} />
          ) : null}

          <div className="auth-field">
            <label htmlFor="addr-recipient">Recipient full name</label>
            <input
              id="addr-recipient"
              name="recipientName"
              type="text"
              autoComplete="name"
              maxLength={120}
              required
              defaultValue={editing?.recipientName ?? ""}
              placeholder="Recipient name"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="addr-phone">Mobile number</label>
            <input
              id="addr-phone"
              name="phone"
              type="tel"
              autoComplete="tel"
              inputMode="tel"
              required
              defaultValue={editing?.phone ?? ""}
              placeholder="+919000000000"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="addr-line1">House / Flat / Street address</label>
            <input
              id="addr-line1"
              name="line1"
              type="text"
              autoComplete="address-line1"
              maxLength={200}
              required
              defaultValue={editing?.line1 ?? ""}
              placeholder="House no., building, street"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="addr-line2">Apartment, landmark (optional)</label>
            <input
              id="addr-line2"
              name="line2"
              type="text"
              autoComplete="address-line2"
              maxLength={200}
              defaultValue={editing?.line2 ?? ""}
              placeholder="Landmark or floor"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="addr-city">City / Town</label>
            <input
              id="addr-city"
              name="city"
              type="text"
              autoComplete="address-level2"
              maxLength={100}
              required
              defaultValue={editing?.city ?? ""}
              placeholder="Jaipur"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="addr-state">State / Union Territory</label>
            <input
              id="addr-state"
              name="state"
              type="text"
              autoComplete="address-level1"
              maxLength={100}
              required
              defaultValue={editing?.state ?? ""}
              placeholder="Rajasthan"
            />
          </div>

          <div className="auth-field">
            <label htmlFor="addr-pin">6-digit PIN code</label>
            <input
              id="addr-pin"
              name="postalCode"
              type="text"
              autoComplete="postal-code"
              inputMode="numeric"
              pattern="[1-9][0-9]{5}"
              maxLength={6}
              required
              defaultValue={editing?.postalCode ?? ""}
              placeholder="302001"
            />
          </div>

          <label className="thrisus-checkbox-row" htmlFor="addr-default">
            <input
              id="addr-default"
              name="isDefault"
              type="checkbox"
              defaultChecked={editing?.isDefault ?? initialAddresses.length === 0}
            />
            <span>Set as default delivery address</span>
          </label>

          {activeError ? (
            <div className="auth-alert auth-alert-error" role="alert">
              <p style={{ margin: 0 }}>{activeError}</p>
              {sessionExpired ? (
                <p style={{ margin: "0.375rem 0 0" }}>
                  <Link href="/auth/sign-in?next=%2Faccount%2Faddresses&reason=session_expired">
                    Sign in again
                  </Link>
                </p>
              ) : null}
            </div>
          ) : null}

          {activeMessage ? (
            <p className="auth-alert auth-alert-success" role="status">
              {activeMessage}
            </p>
          ) : null}

          <button
            type="submit"
            className="smoke-action-link auth-submit"
            disabled={pending || isMutating}
          >
            {pending
              ? "Saving..."
              : editing
              ? "Update address"
              : "Save address"}
          </button>
        </form>
      </section>

      <section className="thrisus-address-list" aria-labelledby="saved-addresses-heading">
        <h2 id="saved-addresses-heading" className="thrisus-account-section-title">
          Saved addresses ({initialAddresses.length})
        </h2>

        {initialAddresses.length === 0 ? (
          <div className="auth-card">
            <p className="auth-lead" style={{ marginBottom: 0 }}>
              No saved addresses yet. Add your primary delivery address to speed up
              checkout.
            </p>
          </div>
        ) : (
          <ul className="thrisus-address-cards">
            {initialAddresses.map((addr) => (
              <li
                key={addr.id}
                className="auth-card thrisus-address-card"
                data-testid={`address-card-${addr.id}`}
              >
                <div className="thrisus-address-card__top">
                  <strong>{addr.recipientName}</strong>
                  {addr.isDefault ? (
                    <span className="smoke-badge">Default</span>
                  ) : null}
                </div>

                <p className="thrisus-address-card__lines">
                  {addr.line1}
                  {addr.line2 ? `, ${addr.line2}` : ""}
                  <br />
                  {addr.city}, {addr.state} — {addr.postalCode}
                  <br />
                  Phone: {addr.phone}
                </p>

                <div className="thrisus-address-card__actions">
                  <button
                    type="button"
                    className="auth-secondary-btn"
                    onClick={() => {
                      setEditing(addr);
                      setFeedback(null);
                    }}
                    disabled={isMutating}
                  >
                    Edit
                  </button>

                  {!addr.isDefault ? (
                    <button
                      type="button"
                      className="auth-secondary-btn"
                      onClick={() => handleSetDefault(addr.id)}
                      disabled={isMutating}
                    >
                      Make default
                    </button>
                  ) : null}

                  <button
                    type="button"
                    className="auth-secondary-btn thrisus-btn-danger"
                    onClick={() => handleDelete(addr.id)}
                    disabled={isMutating}
                  >
                    Delete
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
