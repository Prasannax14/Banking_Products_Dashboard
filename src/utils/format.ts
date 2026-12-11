const INR_FORMATTER = new Intl.NumberFormat('en-IN', {
  maximumFractionDigits: 0,
});

/**
 * Formats an integer rupee amount using Indian numbering (lakh/crore).
 * Negatives use U+2212 minus sign before the rupee symbol: "−₹28,99,430".
 */
export function formatINR(amount: number): string {
  const rounded = Math.round(amount);
  if (rounded < 0) {
    return `\u2212\u20B9${INR_FORMATTER.format(Math.abs(rounded))}`;
  }
  return `\u20B9${INR_FORMATTER.format(rounded)}`;
}

/**
 * Formats an amount in compact Indian units (lakh / crore) for inline explanations.
 */
export function formatINRCompact(amount: number): string {
  const abs = Math.abs(Math.round(amount));
  const prefix = amount < 0 ? '\u2212\u20B9' : '\u20B9';
  if (abs >= 1_00_00_000) {
    const cr = Number((abs / 1_00_00_000).toFixed(2));
    return `${prefix}${cr} crore`;
  }
  if (abs >= 1_00_000) {
    const lakh = Number((abs / 1_00_000).toFixed(1));
    return `${prefix}${lakh} lakh`;
  }
  return formatINR(amount);
}

export function formatPercent(rate: number, decimals = 2): string {
  return `${rate.toFixed(decimals)}%`;
}
