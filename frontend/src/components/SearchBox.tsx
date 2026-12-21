import { useEffect, useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { useSearch } from "../api/search";
import {
  SEARCH_FAILED,
  announcement,
  flattenRows,
  moveHighlight,
  nothingMatches,
  searchGroups,
  type SearchGroup,
  type SearchRow,
} from "../lib/search";
import { Icon } from "./Icon";

const PAUSE_MS = 200;

function useDebounced(value: string): string {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [value]);
  return settled;
}

function Message({ children }: { children: string }) {
  return <p className="px-3 py-2 text-sm text-muted">{children}</p>;
}

function Result({
  row,
  id,
  active,
  onPick,
  onHover,
}: {
  row: SearchRow;
  id: string;
  active: boolean;
  onPick: () => void;
  onHover: () => void;
}) {
  return (
    <div
      id={id}
      role="option"
      tabIndex={-1}
      aria-selected={active}
      // Picks on mouse down, before the input loses focus and closes the list.
      onMouseDown={(event) => {
        event.preventDefault();
        onPick();
      }}
      onMouseEnter={onHover}
      className={`cursor-pointer px-3 py-1.5 ${active ? "bg-accent-tint" : ""}`}
    >
      <span className="block font-medium text-ink">{row.label}</span>
      {row.detail ? <span className="block text-sm text-muted">{row.detail}</span> : null}
    </div>
  );
}

function ResultList({
  id,
  groups,
  rows,
  highlighted,
  status,
  onPick,
  onHover,
}: {
  id: string;
  groups: SearchGroup[];
  rows: SearchRow[];
  highlighted: number;
  status: ReactNode;
  onPick: (row: SearchRow) => void;
  onHover: (index: number) => void;
}) {
  return (
    <div
      id={id}
      role="listbox"
      tabIndex={-1}
      aria-label="Search results"
      className="panel absolute left-0 right-0 top-full z-20 mt-1 max-h-96 overflow-auto py-1 shadow-lifted"
    >
      {status}
      {groups.map((group) => (
        <div key={group.heading} role="group" aria-label={group.heading}>
          <p className="px-3 pb-1 pt-2 text-xs font-semibold uppercase tracking-wide text-muted">
            {group.heading}
          </p>
          {group.rows.map((row) => (
            <Result
              key={row.key}
              row={row}
              id={`${id}-${row.key}`}
              active={rows[highlighted]?.key === row.key}
              onPick={() => onPick(row)}
              onHover={() => onHover(rows.indexOf(row))}
            />
          ))}
        </div>
      ))}
    </div>
  );
}

export function SearchBox() {
  const navigate = useNavigate();
  const listId = useId();
  const [typed, setTyped] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(-1);
  const text = useDebounced(typed.trim());
  const { data, isError } = useSearch(text);

  const groups = data && text === typed.trim() ? searchGroups(data) : [];
  const rows = flattenRows(groups);
  const waiting = typed.trim() !== "" && !isError && (typed.trim() !== text || !data);
  const showList = open && typed.trim() !== "";
  const active = rows[highlighted];

  function pick(row: SearchRow) {
    navigate(row.to);
    setTyped("");
    setOpen(false);
    setHighlighted(-1);
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setHighlighted(moveHighlight(highlighted, event.key === "ArrowDown" ? 1 : -1, rows.length));
    } else if (event.key === "Enter" && showList && active) {
      event.preventDefault();
      pick(active);
    } else if (event.key === "Escape") {
      setOpen(false);
    }
  }

  return (
    <div className="relative w-full max-w-md">
      <Icon
        name="search"
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
      />
      <input
        type="text"
        role="combobox"
        aria-label="Search all records"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={active ? `${listId}-${active.key}` : undefined}
        placeholder="Search organizations, contacts and deals"
        className="field-input pl-9"
        autoComplete="off"
        value={typed}
        onChange={(event) => {
          setTyped(event.target.value);
          setOpen(true);
          setHighlighted(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
      />
      <div role="status" className="sr-only">
        {showList && !waiting && !isError ? announcement(rows, highlighted) : ""}
      </div>
      {showList ? (
        <ResultList
          id={listId}
          groups={groups}
          rows={rows}
          highlighted={highlighted}
          onPick={pick}
          onHover={setHighlighted}
          status={
            isError ? (
              <Message>{SEARCH_FAILED}</Message>
            ) : waiting ? (
              <Message>Searching…</Message>
            ) : rows.length === 0 ? (
              <Message>{nothingMatches(text)}</Message>
            ) : null
          }
        />
      ) : null}
    </div>
  );
}
