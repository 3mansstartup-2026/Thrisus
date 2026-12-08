"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import {
  evaluateIndianPincodeStub,
  type PincodeCheckResult,
} from "@/components/pdp/preview-fixtures";

export interface ProductAccordionsProps {
  sku: string;
  weightGrams: number | null;
  dimensionsText: string | null;
  materialDisclosure: string | null;
  platingDisclosure: string | null;
  careInstructions: string | null;
}

/**
 * Interactive accessible `<details>` accordions covering specifications,
 * care tips, and an estimated Indian PIN-code dispatch preview stub.
 */
export function ProductAccordions({
  sku,
  weightGrams,
  dimensionsText,
  materialDisclosure,
  platingDisclosure,
  careInstructions,
}: ProductAccordionsProps) {
  const [pincode, setPincode] = useState("");
  const [pinResult, setPinResult] = useState<PincodeCheckResult | null>(null);

  const handlePinCheck = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setPinResult(evaluateIndianPincodeStub(pincode));
  };

  return (
    <section
      className="thrisus-pdp-section thrisus-pdp-accordions"
      aria-label="Product specifications, care, and delivery check"
      data-testid="pdp-accordions"
    >
      <details className="thrisus-filter-accordion" open>
        <summary className="thrisus-filter-accordion__summary">
          <span>Specifications &amp; Dimensions</span>
        </summary>
        <div className="thrisus-pdp-accordion__body">
          <dl className="thrisus-pdp-spec-dl">
            <div>
              <dt>SKU</dt>
              <dd className="thrisus-tabular">{sku}</dd>
            </div>
            <div>
              <dt>Dimensions &amp; Fit</dt>
              <dd>{dimensionsText ?? "Standard adjustable fit"}</dd>
            </div>
            <div>
              <dt>Gross Weight</dt>
              <dd>{weightGrams !== null ? `${weightGrams} g` : "Pending measurement"}</dd>
            </div>
            <div>
              <dt>Material</dt>
              <dd>{materialDisclosure ?? "Artisan alloy base"}</dd>
            </div>
            <div>
              <dt>Finish</dt>
              <dd>{platingDisclosure ?? "Decorative gold-tone finish"}</dd>
            </div>
          </dl>
        </div>
      </details>

      <details className="thrisus-filter-accordion">
        <summary className="thrisus-filter-accordion__summary">
          <span>Jewellery Care &amp; Anti-Tarnish Tips</span>
        </summary>
        <div className="thrisus-pdp-accordion__body">
          <p className="thrisus-pdp-accordion__copy">
            {careInstructions ??
              "Wipe gently with a soft dry cloth after wear, avoid direct perfume or water contact, and store flat in a closed pouch."}
          </p>
        </div>
      </details>

      <details className="thrisus-filter-accordion" open>
        <summary className="thrisus-filter-accordion__summary">
          <span>Pincode Delivery Check</span>
        </summary>
        <div className="thrisus-pdp-accordion__body">
          <form className="thrisus-pdp-pin-form" onSubmit={handlePinCheck}>
            <label htmlFor="thrisus-pdp-pincode" className="thrisus-sr-only">
              Enter 6-digit Indian PIN code
            </label>
            <input
              id="thrisus-pdp-pincode"
              type="text"
              inputMode="numeric"
              maxLength={6}
              value={pincode}
              onChange={(event) => setPincode(event.target.value)}
              placeholder="Enter 6-digit PIN (e.g. 600001)"
              className="thrisus-pdp-pin-input"
              data-testid="pdp-pincode-input"
            />
            <Button type="submit" variant="secondary" data-testid="pdp-pincode-submit">
              Check
            </Button>
          </form>

          {pinResult ? (
            <p
              className={`thrisus-pdp-pin-result${
                pinResult.valid
                  ? " thrisus-pdp-pin-result--ok"
                  : " thrisus-pdp-pin-result--err"
              }`}
              role="status"
              data-testid="pdp-pincode-status"
            >
              {pinResult.message}
            </p>
          ) : (
            <p className="thrisus-pdp-pin-hint">
              Estimate preview only — courier serviceability and COD availability
              are confirmed at checkout.
            </p>
          )}
        </div>
      </details>
    </section>
  );
}
