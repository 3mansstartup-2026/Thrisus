export const VELVET_BOX_THRESHOLD_PAISE = 249900; // ₹2,499.00

export interface VelvetBoxProgress {
  thresholdPaise: number;
  subtotalPaise: number;
  remainingPaise: number;
  unlocked: boolean;
  percent: number;
}

export function computeVelvetBoxProgress(subtotalPaise: number): VelvetBoxProgress {
  const safeSubtotal = Math.max(0, Math.round(subtotalPaise));
  const remainingPaise = Math.max(0, VELVET_BOX_THRESHOLD_PAISE - safeSubtotal);
  const unlocked = safeSubtotal >= VELVET_BOX_THRESHOLD_PAISE;
  const percent = Math.min(
    100,
    Math.round((safeSubtotal / VELVET_BOX_THRESHOLD_PAISE) * 100)
  );

  return {
    thresholdPaise: VELVET_BOX_THRESHOLD_PAISE,
    subtotalPaise: safeSubtotal,
    remainingPaise,
    unlocked,
    percent,
  };
}
