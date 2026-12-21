import { useState, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError } from "../api/client";
import { useContact, useDeal, useOrganization } from "../api/hooks";
import { DeleteDialog } from "../components/DeleteDialog";
import { ActivityDialog, ContactDialog, DealDialog, OrganizationDialog } from "../components/forms";
import { Money } from "../components/Money";
import { LatePill, StagePill, StatusPill, useIsLate } from "../components/Pills";
import { LoadError, Loading, PageTitle } from "../components/Shell";
import { ContactsTable, DealsTable } from "../components/tables";
import { AuthorLines, Timeline } from "../components/Timeline";
import { formatDate } from "../lib/dates";
import { formatPercent } from "../lib/money";
import { NotFound } from "./NotFound";

function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-x-6 gap-y-3">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-sm text-muted">{label}</dt>
          <dd className="break-words text-ink">
            {value || <span className="text-muted">Not set</span>}
          </dd>
        </div>
      ))}
    </dl>
  );
}

function Section({
  title,
  children,
  action,
}: {
  title: string;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="mt-6" aria-label={title}>
      <div className="mb-2 flex items-center justify-between">
        <h2 className="text-lg">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function useId() {
  const { id } = useParams();
  const n = Number(id);
  return Number.isInteger(n) && n > 0 ? n : 0;
}

function Actions({ onEdit, onDelete }: { onEdit: () => void; onDelete: () => void }) {
  return (
    <>
      <button type="button" className="btn btn-secondary" onClick={onEdit}>
        Edit
      </button>
      <button type="button" className="btn btn-secondary text-error" onClick={onDelete}>
        Delete
      </button>
    </>
  );
}

export function OrganizationPage() {
  const id = useId();
  const { data, error } = useOrganization(id);
  const [dialog, setDialog] = useState<"edit" | "delete">();
  const navigate = useNavigate();
  if (error)
    return error instanceof ApiError && error.status === 404 ? (
      <NotFound what="organization" backTo="/organizations" backLabel="Back to organizations" />
    ) : (
      <LoadError message={error.message} />
    );
  if (!data) return <Loading />;
  const website = data.website
    ? /^https?:\/\//.test(data.website)
      ? data.website
      : `https://${data.website}`
    : null;
  return (
    <>
      <PageTitle
        actions={<Actions onEdit={() => setDialog("edit")} onDelete={() => setDialog("delete")} />}
      >
        {data.name}
      </PageTitle>
      <AuthorLines record={data} className="-mt-2 mb-3" />
      <div className="panel p-5">
        <Facts
          items={[
            ["Industry", data.industry],
            [
              "Website",
              website ? (
                <a className="link" href={website} target="_blank" rel="noreferrer">
                  {data.website}
                </a>
              ) : null,
            ],
            ["Contacts", <span className="font-mono">{data.contacts.length}</span>],
            ["Open deals", <span className="font-mono">{data.open_deal_count}</span>],
          ]}
        />
        {data.notes ? (
          <p className="mt-4 border-t border-hairline pt-3 text-ink">{data.notes}</p>
        ) : null}
      </div>
      <Section title="Contacts">
        <ContactsTable rows={data.contacts} organizationId={data.id} searchable={false} />
      </Section>
      <Section title="Deals">
        <DealsTable rows={data.deals} organizationId={data.id} searchable={false} />
      </Section>
      {dialog === "edit" ? (
        <OrganizationDialog organization={data} onClose={() => setDialog(undefined)} />
      ) : null}
      {dialog === "delete" ? (
        <DeleteDialog
          resource="organizations"
          id={data.id}
          name={data.name}
          onClose={() => setDialog(undefined)}
          onDeleted={() => navigate("/organizations")}
        />
      ) : null}
    </>
  );
}

export function ContactPage() {
  const id = useId();
  const { data, error } = useContact(id);
  const [dialog, setDialog] = useState<"edit" | "delete" | "log">();
  const navigate = useNavigate();
  if (error)
    return error instanceof ApiError && error.status === 404 ? (
      <NotFound what="contact" backTo="/contacts" backLabel="Back to contacts" />
    ) : (
      <LoadError message={error.message} />
    );
  if (!data) return <Loading />;
  return (
    <>
      <PageTitle
        actions={<Actions onEdit={() => setDialog("edit")} onDelete={() => setDialog("delete")} />}
      >
        {data.name}
      </PageTitle>
      <AuthorLines record={data} className="-mt-2 mb-3" />
      <div className="panel p-5">
        <Facts
          items={[
            [
              "Organization",
              <Link className="link" to={`/organizations/${data.organization_id}`}>
                {data.organization_name}
              </Link>,
            ],
            ["Status", <StatusPill status={data.status} />],
            ["Job title", data.job_title],
            [
              "Email",
              data.email ? (
                <a className="link" href={`mailto:${data.email}`}>
                  {data.email}
                </a>
              ) : null,
            ],
            ["Phone", data.phone],
          ]}
        />
      </div>
      <Section title="Deals">
        {data.deals.length === 0 ? (
          <p className="text-muted">{data.name} is not the main contact on any deals.</p>
        ) : (
          <ul className="panel divide-y divide-hairline">
            {data.deals.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 px-4 py-2.5">
                <Link className="link font-semibold" to={`/deals/${d.id}`}>
                  {d.name}
                </Link>
                <span className="flex items-center gap-3">
                  <StagePill stage={d.stage} />
                  <Money value={d.value} className="font-mono text-sm" />
                </span>
              </li>
            ))}
          </ul>
        )}
      </Section>
      <Section
        title="Timeline"
        action={
          <button type="button" className="btn btn-primary" onClick={() => setDialog("log")}>
            Log activity
          </button>
        }
      >
        <div className="panel px-4">
          <Timeline activities={data.timeline} />
        </div>
      </Section>
      {dialog === "edit" ? (
        <ContactDialog contact={data} onClose={() => setDialog(undefined)} />
      ) : null}
      {dialog === "delete" ? (
        <DeleteDialog
          resource="contacts"
          id={data.id}
          name={data.name}
          onClose={() => setDialog(undefined)}
          onDeleted={() => navigate("/contacts")}
        />
      ) : null}
      {dialog === "log" ? (
        <ActivityDialog
          contactId={data.id}
          contactDeals={data.deals}
          onClose={() => setDialog(undefined)}
        />
      ) : null}
    </>
  );
}

export function DealPage() {
  const id = useId();
  const { data, error } = useDeal(id);
  const [dialog, setDialog] = useState<"edit" | "delete" | "log">();
  const navigate = useNavigate();
  const isLate = useIsLate();
  if (error)
    return error instanceof ApiError && error.status === 404 ? (
      <NotFound what="deal" backTo="/deals" backLabel="Back to deals" />
    ) : (
      <LoadError message={error.message} />
    );
  if (!data) return <Loading />;
  const late = isLate(data);
  return (
    <>
      <PageTitle
        actions={<Actions onEdit={() => setDialog("edit")} onDelete={() => setDialog("delete")} />}
      >
        {data.name}
      </PageTitle>
      <AuthorLines record={data} className="-mt-2 mb-3" />
      <div className="panel p-5">
        <Facts
          items={[
            [
              "Organization",
              <Link className="link" to={`/organizations/${data.organization_id}`}>
                {data.organization_name}
              </Link>,
            ],
            [
              "Main contact",
              data.contact_id ? (
                <Link className="link" to={`/contacts/${data.contact_id}`}>
                  {data.contact_name}
                </Link>
              ) : null,
            ],
            ["Stage", <StagePill stage={data.stage} />],
            ["Value", <Money value={data.value} className="font-mono" />],
            ["Probability", <span className="font-mono">{formatPercent(data.probability)}</span>],
            ["Expected revenue", <Money value={data.expected_revenue} className="font-mono" />],
            [
              "Close date",
              <span className="inline-flex items-center gap-2">
                <span className={late ? "font-medium text-error" : ""}>
                  {formatDate(data.close_date)}
                </span>
                {late ? <LatePill /> : null}
              </span>,
            ],
          ]}
        />
      </div>
      <Section
        title="Timeline"
        action={
          <button type="button" className="btn btn-primary" onClick={() => setDialog("log")}>
            Log activity
          </button>
        }
      >
        <div className="panel px-4">
          <Timeline activities={data.timeline} showDealLink={false} />
        </div>
      </Section>
      {dialog === "edit" ? <DealDialog deal={data} onClose={() => setDialog(undefined)} /> : null}
      {dialog === "delete" ? (
        <DeleteDialog
          resource="deals"
          id={data.id}
          name={data.name}
          onClose={() => setDialog(undefined)}
          onDeleted={() => navigate("/deals")}
        />
      ) : null}
      {dialog === "log" ? (
        <ActivityDialog deal={{ id: data.id }} onClose={() => setDialog(undefined)} />
      ) : null}
    </>
  );
}
