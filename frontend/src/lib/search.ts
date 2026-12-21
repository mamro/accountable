/** The top-bar search: turning the server's groups into rows, and moving through them. */

export interface SearchResults {
  organizations: { id: number; name: string }[];
  contacts: { id: number; name: string; organization_name: string }[];
  deals: { id: number; name: string; organization_name: string }[];
}

export interface SearchRow {
  /** Unique across groups, used for the element id and the React key. */
  key: string;
  group: string;
  label: string;
  /** Muted text under the name: the organization. */
  detail: string | null;
  to: string;
}

export interface SearchGroup {
  heading: string;
  rows: SearchRow[];
}

export const SEARCH_FAILED = "Search isn't working. Try again.";

/** Groups in a fixed order, leaving out any group with no matches. */
export function searchGroups(results: SearchResults): SearchGroup[] {
  const groups: SearchGroup[] = [
    {
      heading: "Organizations",
      rows: results.organizations.map((o) => ({
        key: `organization-${o.id}`,
        group: "Organizations",
        label: o.name,
        detail: null,
        to: `/organizations/${o.id}`,
      })),
    },
    {
      heading: "Contacts",
      rows: results.contacts.map((c) => ({
        key: `contact-${c.id}`,
        group: "Contacts",
        label: c.name,
        detail: c.organization_name,
        to: `/contacts/${c.id}`,
      })),
    },
    {
      heading: "Deals",
      rows: results.deals.map((d) => ({
        key: `deal-${d.id}`,
        group: "Deals",
        label: d.name,
        detail: d.organization_name,
        to: `/deals/${d.id}`,
      })),
    },
  ];
  return groups.filter((group) => group.rows.length > 0);
}

/** Every row in the order it is shown, so the arrow keys can walk across groups. */
export function flattenRows(groups: SearchGroup[]): SearchRow[] {
  return groups.flatMap((group) => group.rows);
}

/** The highlighted index after an arrow key. Wraps at both ends; nothing highlighted is -1. */
export function moveHighlight(current: number, step: 1 | -1, count: number): number {
  if (count === 0) return -1;
  if (current < 0) return step === 1 ? 0 : count - 1;
  return (current + step + count) % count;
}

export function nothingMatches(text: string): string {
  return `Nothing matches “${text}”`;
}

/** For screen readers: how many results there are and which one is highlighted. */
export function announcement(rows: SearchRow[], highlighted: number): string {
  const count = `${rows.length} ${rows.length === 1 ? "result" : "results"}`;
  const row = rows[highlighted];
  return row ? `${count}. ${row.group.replace(/s$/, "")}: ${row.label}` : count;
}
