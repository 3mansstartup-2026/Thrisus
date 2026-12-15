export const HSN_IMITATION_JEWELLERY = "7117";
export const HIGH_VALUE_COD_THRESHOLD_PAISE = 299900; // ₹2,999.00

export interface GstSplitBreakdown {
  hsnCode: string;
  gstRatePercent: number;
  taxMode: "intra_state" | "inter_state";
  taxableValuePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalGstPaise: number;
  grandTotalPaise: number;
}

export function isTamilNaduState(stateName: string | null | undefined): boolean {
  if (!stateName) return false;
  const normalized = stateName.trim().toLowerCase().replace(/\s+/g, " ");
  return normalized === "tamil nadu" || normalized === "tamilnadu" || normalized === "tn";
}

export function isHighValueCodOrder(input: {
  paymentMethod: string;
  paymentStatus: string;
  totalPaise: number;
}): boolean {
  return (
    input.paymentMethod.toLowerCase() === "cod" &&
    input.paymentStatus.toLowerCase() === "unpaid" &&
    input.totalPaise > HIGH_VALUE_COD_THRESHOLD_PAISE
  );
}

/**
 * Computes deterministic integer-paise GST breakdown for HSN 7117 (3% GST).
 * Retail total is GST-inclusive: taxable = round(total * 100 / 103).
 * Tamil Nadu -> CGST (1.5%) + SGST (1.5%); Inter-state -> IGST (3%).
 */
export function computeHsn7117GstSplit(input: {
  totalPaise: number;
  shippingState: string | null | undefined;
}): GstSplitBreakdown {
  const safeTotal = Math.max(0, Math.round(input.totalPaise));
  const taxableValuePaise = Math.round((safeTotal * 100) / 103);
  const totalGstPaise = Math.max(0, safeTotal - taxableValuePaise);

  if (isTamilNaduState(input.shippingState)) {
    const cgstPaise = Math.floor(totalGstPaise / 2);
    const sgstPaise = totalGstPaise - cgstPaise;
    return {
      hsnCode: HSN_IMITATION_JEWELLERY,
      gstRatePercent: 3,
      taxMode: "intra_state",
      taxableValuePaise,
      cgstPaise,
      sgstPaise,
      igstPaise: 0,
      totalGstPaise,
      grandTotalPaise: safeTotal,
    };
  }

  return {
    hsnCode: HSN_IMITATION_JEWELLERY,
    gstRatePercent: 3,
    taxMode: "inter_state",
    taxableValuePaise,
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise: totalGstPaise,
    totalGstPaise,
    grandTotalPaise: safeTotal,
  };
}
