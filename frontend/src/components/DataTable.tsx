import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import { useId, useMemo, useState, type ReactNode } from "react";
import { compareValues, rowMatches, type Cell } from "../lib/table";
import { Icon } from "./Icon";

export interface Col<T> {
  id: string;
  header: string;
  /** What the column sorts and searches on. */
  value: (row: T) => Cell;
  /** Sort on something other than the searched value (for example, stage order). */
  sortValue?: (row: T) => Cell;
  /** What the cell shows, when it is more than the value. */
  cell?: (row: T) => ReactNode;
  align?: "right";
  mono?: boolean;
  /** Include in the search box (default true). */
  search?: boolean;
}

interface Props<T> {
  columns: Col<T>[];
  rows: T[];
  rowKey: (row: T) => number;
  /** Order shown until a heading is clicked. */
  defaultCompare: (a: T, b: T) => number;
  label: string;
  noun: string;
  onAdd?: () => void;
  addLabel?: string;
  onEdit?: (row: T) => void;
  onDelete?: (row: T) => void;
  toolbar?: ReactNode;
  searchable?: boolean;
  rowFilter?: (row: T) => boolean;
  emptyHint?: string;
  rowLabel?: (row: T) => string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  defaultCompare,
  label,
  noun,
  onAdd,
  addLabel,
  onEdit,
  onDelete,
  toolbar,
  searchable = true,
  rowFilter,
  emptyHint,
  rowLabel,
}: Props<T>) {
  const [sorting, setSorting] = useState<SortingState>([]);
  const [query, setQuery] = useState("");
  const searchId = useId();

  const data = useMemo(() => {
    const filtered = rowFilter ? rows.filter(rowFilter) : rows;
    return [...filtered].sort(defaultCompare);
  }, [rows, rowFilter, defaultCompare]);

  const searchColumns = columns.filter((c) => c.search !== false);
  const defs = useMemo<ColumnDef<T>[]>(
    () =>
      columns.map((c) => ({
        id: c.id,
        header: c.header,
        accessorFn: (row) => (c.sortValue ?? c.value)(row) ?? "",
        sortingFn: (a, b, id) => compareValues(a.getValue(id) as Cell, b.getValue(id) as Cell),
        sortUndefined: "last" as const,
        cell: (ctx) => (c.cell ? c.cell(ctx.row.original) : (ctx.getValue() as ReactNode)),
      })),
    [columns],
  );

  // Only matters if React Compiler is adopted: it would skip memoizing this component.
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns: defs,
    state: { sorting, globalFilter: query },
    onSortingChange: setSorting,
    onGlobalFilterChange: setQuery,
    globalFilterFn: (row, _id, filter) =>
      rowMatches(
        searchColumns.map((c) => c.value(row.original)),
        String(filter),
      ),
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    sortDescFirst: false,
    enableSortingRemoval: true,
  });

  const visible = table.getRowModel().rows;
  const hasActions = !!(onEdit || onDelete);

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        {searchable ? (
          <div className="relative w-full max-w-xs">
            <label htmlFor={searchId} className="sr-only">
              Search {label}
            </label>
            <Icon
              name="search"
              className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-muted"
            />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={`Search ${label}`}
              className="field-input pl-9"
            />
          </div>
        ) : null}
        {toolbar}
        {onAdd ? (
          <button type="button" className="btn btn-primary ml-auto" onClick={onAdd}>
            <Icon name="plus" /> {addLabel ?? "Add"}
          </button>
        ) : null}
      </div>

      <div className="panel overflow-x-auto">
        <table className="w-full border-collapse text-left text-sm" aria-label={label}>
          <thead>
            {table.getHeaderGroups().map((group) => (
              <tr key={group.id} className="border-b border-hairline">
                {group.headers.map((header, i) => {
                  const col = columns[i];
                  const dir = header.column.getIsSorted();
                  return (
                    <th
                      key={header.id}
                      scope="col"
                      aria-sort={
                        dir === "asc" ? "ascending" : dir === "desc" ? "descending" : "none"
                      }
                      className={`px-4 py-2.5 font-medium text-muted ${col.align === "right" ? "text-right" : ""}`}
                    >
                      <button
                        type="button"
                        onClick={header.column.getToggleSortingHandler()}
                        className={`inline-flex items-center gap-1 hover:text-ink ${col.align === "right" ? "flex-row-reverse" : ""}`}
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {dir ? (
                          <Icon
                            name={dir === "asc" ? "up" : "down"}
                            className="h-3.5 w-3.5 text-accent"
                          />
                        ) : null}
                      </button>
                    </th>
                  );
                })}
                {hasActions ? (
                  <th scope="col" className="px-4 py-2.5">
                    <span className="sr-only">Actions</span>
                  </th>
                ) : null}
              </tr>
            ))}
          </thead>
          <tbody>
            {visible.map((row) => (
              <tr
                key={rowKey(row.original)}
                className="border-b border-hairline last:border-0 hover:bg-page/60"
              >
                {row.getVisibleCells().map((cell, i) => {
                  const col = columns[i];
                  return (
                    <td
                      key={cell.id}
                      className={`px-4 py-2.5 align-middle ${col.align === "right" ? "whitespace-nowrap text-right" : ""} ${col.mono ? "font-mono text-[13px]" : ""}`}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  );
                })}
                {hasActions ? (
                  <td className="whitespace-nowrap px-4 py-2.5 text-right">
                    {onEdit ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-small mr-1.5"
                        onClick={() => onEdit(row.original)}
                        aria-label={rowLabel ? `Edit ${rowLabel(row.original)}` : undefined}
                      >
                        Edit
                      </button>
                    ) : null}
                    {onDelete ? (
                      <button
                        type="button"
                        className="btn btn-secondary btn-small text-error"
                        onClick={() => onDelete(row.original)}
                        aria-label={rowLabel ? `Delete ${rowLabel(row.original)}` : undefined}
                      >
                        Delete
                      </button>
                    ) : null}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
        {visible.length === 0 ? (
          <div className="px-4 py-10 text-center">
            {rows.length === 0 ? (
              <>
                <p className="font-serif text-xl italic text-muted">No {noun} yet.</p>
                {emptyHint ? <p className="mt-1 text-sm text-muted">{emptyHint}</p> : null}
                {onAdd ? (
                  <button type="button" className="btn btn-primary mt-3" onClick={onAdd}>
                    {addLabel ?? "Add"}
                  </button>
                ) : null}
              </>
            ) : (
              <p className="text-muted">No {noun} match your search.</p>
            )}
          </div>
        ) : null}
      </div>
    </div>
  );
}
