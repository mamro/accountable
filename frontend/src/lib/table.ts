export type Cell = string | number | null | undefined;

/** Compare two cell values: numbers by size, text ignoring case, empty values last. */
export function compareValues(a: Cell, b: Cell): number {
  const aEmpty = a === null || a === undefined || a === "";
  const bEmpty = b === null || b === undefined || b === "";
  if (aEmpty || bEmpty) return aEmpty === bEmpty ? 0 : aEmpty ? 1 : -1;
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), "en", { sensitivity: "base", numeric: true });
}

/** True when every word of the query appears in at least one of the cells. */
export function rowMatches(cells: Cell[], query: string): boolean {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const haystack = cells
    .filter((c) => c !== null && c !== undefined)
    .map((c) => String(c).toLowerCase());
  return words.every((w) => haystack.some((h) => h.includes(w)));
}

export type SortDir = "asc" | "desc";

export function sortRows<T>(rows: T[], value: (row: T) => Cell, dir: SortDir): T[] {
  const sign = dir === "asc" ? 1 : -1;
  return rows
    .map((row, index) => ({ row, index }))
    .sort((x, y) => {
      const ax = value(x.row);
      const ay = value(y.row);
      const empty = (v: Cell) => v === null || v === undefined || v === "";
      // empty values stay last in either direction
      if (empty(ax) || empty(ay)) return compareValues(ax, ay) || x.index - y.index;
      return sign * compareValues(ax, ay) || x.index - y.index;
    })
    .map((x) => x.row);
}
