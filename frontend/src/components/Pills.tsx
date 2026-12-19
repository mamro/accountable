import { useMeta } from "../api/hooks";
import type { Deal } from "../api/types";
import { isLate } from "../lib/pipeline";
import { todayISO } from "../lib/dates";

export function StagePill({ stage }: { stage: string }) {
  const { data } = useMeta();
  const label = data?.stages.find((s) => s.id === stage)?.label ?? stage;
  const cls = stage === "won" ? "pill pill-won" : stage === "lost" ? "pill pill-lost" : "pill";
  return <span className={cls}>{label}</span>;
}

export function LatePill() {
  return <span className="pill pill-late">Late</span>;
}

/** Late is worked out here from the stage and today's date, so it is right the moment a card moves. */
export function useIsLate() {
  const { data } = useMeta();
  const today = todayISO();
  return (
    deal: Pick<Deal, "stage" | "close_date" | "value" | "probability" | "id" | "position">,
  ) => (data ? isLate(deal, today, data.stages) : false);
}

export function StatusPill({ status }: { status: string }) {
  return <span className="pill capitalize">{status}</span>;
}
