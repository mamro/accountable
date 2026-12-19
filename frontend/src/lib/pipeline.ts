import { addDays } from "./dates";

export interface Stage {
  id: string;
  label: string;
  probability: number;
  open: boolean;
  order: number;
}

export interface DealLike {
  id: number;
  stage: string;
  value: number;
  probability: number;
  close_date: string;
  position: number;
}

export function isOpenStage(stages: Stage[], stage: string): boolean {
  return stages.find((s) => s.id === stage)?.open ?? false;
}

/** Open and closing before today. A deal closing today is not late. */
export function isLate(deal: DealLike, today: string, stages: Stage[]): boolean {
  return isOpenStage(stages, deal.stage) && deal.close_date < today;
}

export function expectedRevenue(deal: Pick<DealLike, "value" | "probability">): number {
  return (deal.value * deal.probability) / 100;
}

export interface Totals {
  count: number;
  value: number;
  expected: number;
}

export function totalsOf(deals: DealLike[]): Totals {
  return {
    count: deals.length,
    value: deals.reduce((sum, d) => sum + d.value, 0),
    expected: deals.reduce((sum, d) => sum + expectedRevenue(d), 0),
  };
}

/** Open pipeline totals: one definition of "open" and of expected revenue, shared with the board. */
export function openTotals(deals: DealLike[], stages: Stage[]): Totals {
  return totalsOf(deals.filter((d) => isOpenStage(stages, d.stage)));
}

export function columnDeals<T extends DealLike>(deals: T[], stage: string): T[] {
  return deals
    .filter((d) => d.stage === stage)
    .sort((a, b) => a.position - b.position || a.id - b.id);
}

export function columnTotals(deals: DealLike[], stage: string): Totals {
  const totals = totalsOf(deals.filter((d) => d.stage === stage));
  // A Lost deal never brings revenue, whatever its probability says.
  if (stage === "lost") totals.expected = 0;
  if (stage === "won") totals.expected = totals.value;
  return totals;
}

/**
 * Apply a drop: the deal goes to `index` in `stage`. Mirrors the backend rules so the board
 * can update at once: a new stage resets the probability to its default and Won or Lost sets
 * the close date to today; a move inside a column changes only positions.
 */
export function applyMove<T extends DealLike>(
  deals: T[],
  dealId: number,
  stage: string,
  index: number,
  stages: Stage[],
  today: string,
): T[] {
  const moving = deals.find((d) => d.id === dealId);
  if (!moving) return deals;
  const target = stages.find((s) => s.id === stage);
  if (!target) return deals;

  const changedStage = moving.stage !== stage;
  const updated: T = changedStage
    ? {
        ...moving,
        stage,
        probability: target.probability,
        close_date: target.open ? moving.close_date : today,
      }
    : moving;

  const others = deals.filter((d) => d.id !== dealId);
  const destination = columnDeals(others, stage);
  const at = Math.max(0, Math.min(index, destination.length));
  destination.splice(at, 0, updated);

  const renumbered = new Map<number, T>();
  destination.forEach((d, position) => renumbered.set(d.id, { ...d, position }));
  if (changedStage) {
    columnDeals(others, moving.stage).forEach((d, position) =>
      renumbered.set(d.id, { ...d, position }),
    );
  }
  return deals.map((d) => renumbered.get(d.id) ?? d);
}

/** Close date offered for a deal added in a column: 30 days out when open, today when closed. */
export function defaultCloseDate(stage: Stage, today: string): string {
  return stage.open ? addDays(today, 30) : today;
}

/** Where a dropped card goes in a column: after every card whose middle is above the drop point. */
export function dropIndex(cardMiddles: number[], dropY: number): number {
  return cardMiddles.filter((m) => m < dropY).length;
}
