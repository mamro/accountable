import { useState } from "react";
import { Link } from "react-router-dom";
import { useToggleDone } from "../api/hooks";
import type { Activity, Authored } from "../api/types";
import { authorLines } from "../lib/author";
import { formatDate, formatDateTime, todayISO } from "../lib/dates";
import { Check } from "./Check";
import { DeleteActivityDialog } from "./DeleteDialog";
import { ActivityDialog } from "./forms";
import { Icon } from "./Icon";

export const ACTIVITY_LABEL: Record<string, string> = {
  note: "Note",
  call: "Call",
  email: "Email",
  stage_change: "Stage change",
};
export const ACTIVITY_ICON: Record<string, string> = {
  note: "note",
  call: "phone",
  email: "mail",
  stage_change: "arrow",
};

export function ActivityIcon({ type }: { type: string }) {
  return (
    <span className="ring">
      <Icon name={ACTIVITY_ICON[type] ?? "note"} />
    </span>
  );
}

/** "Added by …" and, when someone else changed it later, "Last changed by …". */
export function AuthorLines({ record, className = "" }: { record: Authored; className?: string }) {
  return (
    <div className={`text-xs text-muted ${className}`} data-testid="author-lines">
      {authorLines(record).map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

export function Timeline({
  activities,
  showDealLink = true,
}: {
  activities: Activity[];
  showDealLink?: boolean;
}) {
  const [editing, setEditing] = useState<Activity>();
  const [deleting, setDeleting] = useState<Activity>();
  const toggle = useToggleDone();
  const today = todayISO();

  if (activities.length === 0) {
    return <p className="py-4 font-serif text-lg italic text-muted">Nothing logged yet.</p>;
  }

  return (
    <>
      <ol className="divide-y divide-hairline" aria-label="Timeline">
        {activities.map((a) => {
          const overdue = a.follow_up_date !== null && !a.done && a.follow_up_date < today;
          return (
            <li key={a.id} className="flex gap-3 py-3" data-testid="timeline-entry">
              <ActivityIcon type={a.type} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <span className="font-semibold text-ink">{ACTIVITY_LABEL[a.type]}</span>
                  <span className="text-muted">{formatDateTime(a.occurred_at)}</span>
                  {showDealLink && a.deal_id ? (
                    <Link className="link" to={`/deals/${a.deal_id}`}>
                      {a.deal_name}
                    </Link>
                  ) : null}
                </div>
                <p className="mt-0.5 text-ink">{a.description}</p>
                <AuthorLines record={a} className="mt-0.5" />
                {a.follow_up_date ? (
                  <div className="mt-1.5 flex items-center gap-2 text-sm">
                    <Check
                      checked={a.done}
                      label={`Mark follow-up done: ${a.description}`}
                      onChange={(done) => toggle.mutate({ id: a.id, done })}
                    />
                    <span className={overdue ? "font-medium text-error" : "text-muted"}>
                      Follow up {formatDate(a.follow_up_date)}
                      {a.done ? " (done)" : overdue ? " (overdue)" : ""}
                    </span>
                  </div>
                ) : null}
              </div>
              {a.type !== "stage_change" ? (
                <div className="flex flex-none items-start gap-1.5">
                  <button
                    type="button"
                    className="btn btn-secondary btn-small"
                    onClick={() => setEditing(a)}
                    aria-label={`Edit ${ACTIVITY_LABEL[a.type].toLowerCase()}: ${a.description}`}
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary btn-small text-error"
                    onClick={() => setDeleting(a)}
                    aria-label={`Delete ${ACTIVITY_LABEL[a.type].toLowerCase()}: ${a.description}`}
                  >
                    Delete
                  </button>
                </div>
              ) : null}
            </li>
          );
        })}
      </ol>
      {editing ? <ActivityDialog activity={editing} onClose={() => setEditing(undefined)} /> : null}
      {deleting ? (
        <DeleteActivityDialog id={deleting.id} onClose={() => setDeleting(undefined)} />
      ) : null}
    </>
  );
}
