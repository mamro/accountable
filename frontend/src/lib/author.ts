import type { Authored } from "../api/types";

export const SAMPLE_DATA = "Sample data";

/** The lines under a record: who added it and, only when it is someone else, who last changed it. */
export function authorLines(record: Authored): string[] {
  const added = `Added by ${record.created_by_email ?? SAMPLE_DATA}`;
  const changedByAnother =
    record.updated_by_id !== null && record.updated_by_id !== record.created_by_id;
  return changedByAnother ? [added, `Last changed by ${record.updated_by_email}`] : [added];
}
