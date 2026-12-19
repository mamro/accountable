/** Money is always written with its currency: `$48,000 USD`, compact `$48K USD`. */

export interface MoneyParts {
  amount: string;
  currency: "USD";
}

export function moneyParts(value: number, opts: { compact?: boolean } = {}): MoneyParts {
  const rounded = Math.round(value);
  if (!opts.compact || Math.abs(rounded) < 1000) {
    return {
      amount: `${rounded < 0 ? "-" : ""}$${Math.abs(rounded).toLocaleString("en-US")}`,
      currency: "USD",
    };
  }
  const abs = Math.abs(rounded);
  const [divisor, suffix] = abs >= 999_950 ? [1_000_000, "M"] : [1000, "K"];
  const scaled = Math.round((abs / divisor) * 10) / 10;
  const text = Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(1);
  return { amount: `${rounded < 0 ? "-" : ""}$${text}${suffix}`, currency: "USD" };
}

export function formatMoney(value: number, opts: { compact?: boolean } = {}): string {
  const p = moneyParts(value, opts);
  return `${p.amount} ${p.currency}`;
}

/** Axis tick such as `$60K`; the axis title carries "USD". */
export function formatAxisMoney(value: number): string {
  return moneyParts(value, { compact: true }).amount;
}

export function formatPercent(value: number): string {
  return `${Math.round(value)}%`;
}
