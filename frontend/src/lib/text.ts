export function plural(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}

export function joinList(items: string[]): string {
  if (items.length <= 1) return items.join("");
  return `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;
}

export type DeleteKind = "organization" | "contact" | "deal" | "activity";

export interface DeletePreview {
  contacts?: number;
  deals?: number;
  activities?: number;
  unlink_activities?: number;
  unlink_deals?: number;
}

/** The sentence in the delete confirmation, built from the preview counts. */
export function describeDelete(kind: DeleteKind, name: string, p: DeletePreview): string {
  const gone: string[] = [];
  if (p.contacts) gone.push(plural(p.contacts, "contact"));
  if (p.deals && kind !== "deal") gone.push(plural(p.deals, "deal"));
  if (p.activities) gone.push(plural(p.activities, "activity", "activities"));
  const parts: string[] = [];
  parts.push(
    gone.length
      ? `Deleting ${name} also deletes ${joinList(gone)}.`
      : `Deleting ${name} does not delete anything else.`,
  );
  if (kind === "contact") {
    if (p.unlink_activities)
      parts.push(
        `${plural(p.unlink_activities, "activity", "activities")} on deals will stay on the deal.`,
      );
    if (p.unlink_deals) parts.push(`${plural(p.unlink_deals, "deal")} will have no main contact.`);
  }
  return parts.join(" ");
}
