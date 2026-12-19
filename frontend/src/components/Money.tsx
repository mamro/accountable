import { moneyParts } from "../lib/money";

/** An amount with its currency: the amount in the text colour, "USD" smaller and muted. */
export function Money({
  value,
  compact,
  className,
}: {
  value: number;
  compact?: boolean;
  className?: string;
}) {
  const p = moneyParts(value, { compact });
  return (
    <span className={className}>
      {p.amount} <span className="currency">{p.currency}</span>
    </span>
  );
}
