import { useMemo, useState } from "react";
import { useContacts, useDeals, useOrganizations } from "../api/hooks";
import { ContactsTable, DealsTable, OrganizationsTable } from "../components/tables";
import { Icon } from "../components/Icon";
import { LoadError, Loading, PageTitle } from "../components/Shell";
import type { Contact } from "../api/types";

export function OrganizationsPage() {
  const { data, error } = useOrganizations();
  return (
    <>
      <PageTitle>Organizations</PageTitle>
      {error ? (
        <LoadError message={error.message} />
      ) : !data ? (
        <Loading />
      ) : (
        <OrganizationsTable rows={data} />
      )}
    </>
  );
}

const STATUS_FILTERS = [
  { id: "all", label: "All", icon: "users" },
  { id: "lead", label: "Lead", icon: "plus" },
  { id: "qualified", label: "Qualified", icon: "check" },
  { id: "customer", label: "Customer", icon: "briefcase" },
] as const;

export function ContactsPage() {
  const { data, error } = useContacts();
  const [status, setStatus] = useState<string>("all");
  const counts = useMemo(() => {
    const c: Record<string, number> = {
      all: data?.length ?? 0,
      lead: 0,
      qualified: 0,
      customer: 0,
    };
    data?.forEach((x) => {
      c[x.status] += 1;
    });
    return c;
  }, [data]);
  const filter = useMemo(
    () => (status === "all" ? undefined : (c: Contact) => c.status === status),
    [status],
  );

  return (
    <>
      <PageTitle>Contacts</PageTitle>
      {error ? (
        <LoadError message={error.message} />
      ) : !data ? (
        <Loading />
      ) : (
        <>
          <div
            role="radiogroup"
            aria-label="Filter by status"
            className="mb-3 flex flex-wrap gap-2.5"
          >
            {STATUS_FILTERS.map((f) => {
              const on = status === f.id;
              return (
                <button
                  key={f.id}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setStatus(f.id)}
                  className={`panel flex items-center gap-2.5 py-1.5 pl-2 pr-4 text-left ${on ? "!border-accent ring-1 ring-accent" : ""}`}
                >
                  <span className={`ring ${on ? "" : "ring-grey"}`}>
                    <Icon name={f.icon} />
                  </span>
                  <span className="font-medium text-ink">{f.label}</span>
                  <span
                    className="font-mono text-sm text-muted"
                    aria-label={`${counts[f.id]} contacts`}
                  >
                    {counts[f.id]}
                  </span>
                </button>
              );
            })}
          </div>
          <ContactsTable rows={data} rowFilter={filter} />
        </>
      )}
    </>
  );
}

export function DealsPage() {
  const { data, error } = useDeals();
  return (
    <>
      <PageTitle>Deals</PageTitle>
      {error ? (
        <LoadError message={error.message} />
      ) : !data ? (
        <Loading />
      ) : (
        <DealsTable rows={data} />
      )}
    </>
  );
}
