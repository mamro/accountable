import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useMeta } from "../api/hooks";
import type { Contact, Deal, Organization } from "../api/types";
import { formatDate } from "../lib/dates";
import { compareValues } from "../lib/table";
import { formatPercent } from "../lib/money";
import { ContactDialog, DealDialog, OrganizationDialog } from "./forms";
import { DataTable, type Col } from "./DataTable";
import { DeleteDialog } from "./DeleteDialog";
import { Money } from "./Money";
import { LatePill, StagePill, StatusPill, useIsLate } from "./Pills";
import type { ReactNode } from "react";

type DialogState<T> =
  { mode: "add" } | { mode: "edit"; row: T } | { mode: "delete"; row: T } | null;

export function OrganizationsTable({
  rows,
  searchable = true,
}: {
  rows: Organization[];
  searchable?: boolean;
}) {
  const [dialog, setDialog] = useState<DialogState<Organization>>(null);
  const navigate = useNavigate();
  const columns = useMemo<Col<Organization>[]>(
    () => [
      {
        id: "name",
        header: "Name",
        value: (r) => r.name,
        cell: (r) => (
          <Link className="link font-semibold" to={`/organizations/${r.id}`}>
            {r.name}
          </Link>
        ),
      },
      { id: "industry", header: "Industry", value: (r) => r.industry },
      { id: "website", header: "Website", value: (r) => r.website },
      {
        id: "contacts",
        header: "Contacts",
        value: (r) => r.contact_count,
        align: "right",
        mono: true,
      },
      {
        id: "open",
        header: "Open deals",
        value: (r) => r.open_deal_count,
        align: "right",
        mono: true,
        search: false,
      },
    ],
    [],
  );
  return (
    <>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        label="organizations"
        noun="organizations"
        defaultCompare={(a, b) => compareValues(a.name, b.name)}
        searchable={searchable}
        onAdd={() => setDialog({ mode: "add" })}
        addLabel="Add organization"
        onEdit={(row) => setDialog({ mode: "edit", row })}
        onDelete={(row) => setDialog({ mode: "delete", row })}
        rowLabel={(r) => r.name}
      />
      {dialog?.mode === "add" ? <OrganizationDialog onClose={() => setDialog(null)} /> : null}
      {dialog?.mode === "edit" ? (
        <OrganizationDialog organization={dialog.row} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.mode === "delete" ? (
        <DeleteDialog
          resource="organizations"
          id={dialog.row.id}
          name={dialog.row.name}
          onClose={() => setDialog(null)}
          onDeleted={() => {
            if (location.pathname !== "/organizations") navigate("/organizations");
          }}
        />
      ) : null}
    </>
  );
}

export function ContactsTable({
  rows,
  organizationId,
  searchable = true,
  toolbar,
  rowFilter,
}: {
  rows: Contact[];
  organizationId?: number;
  searchable?: boolean;
  toolbar?: ReactNode;
  rowFilter?: (c: Contact) => boolean;
}) {
  const [dialog, setDialog] = useState<DialogState<Contact>>(null);
  const showOrg = organizationId === undefined;
  const columns = useMemo<Col<Contact>[]>(() => {
    const cols: Col<Contact>[] = [
      {
        id: "name",
        header: "Name",
        value: (r) => r.name,
        cell: (r) => (
          <Link className="link font-semibold" to={`/contacts/${r.id}`}>
            {r.name}
          </Link>
        ),
      },
    ];
    if (showOrg)
      cols.push({
        id: "org",
        header: "Organization",
        value: (r) => r.organization_name,
        cell: (r) => (
          <Link className="link" to={`/organizations/${r.organization_id}`}>
            {r.organization_name}
          </Link>
        ),
      });
    cols.push(
      { id: "title", header: "Job title", value: (r) => r.job_title },
      { id: "email", header: "Email", value: (r) => r.email },
      { id: "phone", header: "Phone", value: (r) => r.phone },
      {
        id: "status",
        header: "Status",
        value: (r) => r.status,
        cell: (r) => <StatusPill status={r.status} />,
      },
    );
    return cols;
  }, [showOrg]);
  return (
    <>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        label="contacts"
        noun="contacts"
        defaultCompare={(a, b) => compareValues(a.name, b.name)}
        searchable={searchable}
        toolbar={toolbar}
        rowFilter={rowFilter}
        onAdd={() => setDialog({ mode: "add" })}
        addLabel="Add contact"
        onEdit={(row) => setDialog({ mode: "edit", row })}
        onDelete={(row) => setDialog({ mode: "delete", row })}
        rowLabel={(r) => r.name}
      />
      {dialog?.mode === "add" ? (
        <ContactDialog organizationId={organizationId} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.mode === "edit" ? (
        <ContactDialog contact={dialog.row} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.mode === "delete" ? (
        <DeleteDialog
          resource="contacts"
          id={dialog.row.id}
          name={dialog.row.name}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}

export function CloseDate({ deal }: { deal: Deal }) {
  const late = useIsLate()(deal);
  return (
    <span className="inline-flex items-center gap-2 whitespace-nowrap">
      <span className={late ? "font-medium text-error" : ""}>{formatDate(deal.close_date)}</span>
      {late ? <LatePill /> : null}
    </span>
  );
}

export function DealsTable({
  rows,
  organizationId,
  searchable = true,
}: {
  rows: Deal[];
  organizationId?: number;
  searchable?: boolean;
}) {
  const [dialog, setDialog] = useState<DialogState<Deal>>(null);
  const meta = useMeta();
  const order = useMemo(
    () => new Map((meta.data?.stages ?? []).map((s) => [s.id, s.order])),
    [meta.data],
  );
  const label = useMemo(
    () => new Map((meta.data?.stages ?? []).map((s) => [s.id, s.label])),
    [meta.data],
  );
  const showOrg = organizationId === undefined;

  const columns = useMemo<Col<Deal>[]>(() => {
    const cols: Col<Deal>[] = [
      {
        id: "name",
        header: "Name",
        value: (r) => r.name,
        cell: (r) => (
          <Link className="link font-semibold" to={`/deals/${r.id}`}>
            {r.name}
          </Link>
        ),
      },
    ];
    if (showOrg)
      cols.push({
        id: "org",
        header: "Organization",
        value: (r) => r.organization_name,
        cell: (r) => (
          <Link className="link" to={`/organizations/${r.organization_id}`}>
            {r.organization_name}
          </Link>
        ),
      });
    cols.push(
      {
        id: "contact",
        header: "Contact",
        value: (r) => r.contact_name,
        cell: (r) =>
          r.contact_id ? (
            <Link className="link" to={`/contacts/${r.contact_id}`}>
              {r.contact_name}
            </Link>
          ) : (
            <span className="text-muted">None</span>
          ),
      },
      {
        id: "stage",
        header: "Stage",
        value: (r) => label.get(r.stage) ?? r.stage,
        sortValue: (r) => order.get(r.stage) ?? 0,
        cell: (r) => <StagePill stage={r.stage} />,
      },
      {
        id: "value",
        header: "Value",
        value: (r) => r.value,
        cell: (r) => <Money value={r.value} />,
        align: "right",
        mono: true,
        search: false,
      },
      {
        id: "probability",
        header: "Probability",
        value: (r) => r.probability,
        cell: (r) => formatPercent(r.probability),
        align: "right",
        mono: true,
        search: false,
      },
      {
        id: "expected",
        header: "Expected revenue",
        value: (r) => r.expected_revenue,
        cell: (r) => <Money value={r.expected_revenue} />,
        align: "right",
        mono: true,
        search: false,
      },
      {
        id: "close",
        header: "Close date",
        value: (r) => r.close_date,
        cell: (r) => <CloseDate deal={r} />,
      },
    );
    return cols;
  }, [showOrg, order, label]);

  return (
    <>
      <DataTable
        columns={columns}
        rows={rows}
        rowKey={(r) => r.id}
        label="deals"
        noun="deals"
        defaultCompare={(a, b) => compareValues(a.close_date, b.close_date) || a.id - b.id}
        searchable={searchable}
        onAdd={() => setDialog({ mode: "add" })}
        addLabel="Add deal"
        onEdit={(row) => setDialog({ mode: "edit", row })}
        onDelete={(row) => setDialog({ mode: "delete", row })}
        rowLabel={(r) => r.name}
      />
      {dialog?.mode === "add" ? (
        <DealDialog organizationId={organizationId} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.mode === "edit" ? (
        <DealDialog deal={dialog.row} onClose={() => setDialog(null)} />
      ) : null}
      {dialog?.mode === "delete" ? (
        <DeleteDialog
          resource="deals"
          id={dialog.row.id}
          name={dialog.row.name}
          onClose={() => setDialog(null)}
        />
      ) : null}
    </>
  );
}
