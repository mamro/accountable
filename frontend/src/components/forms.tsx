import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useMemo, useState } from "react";
import {
  useForm,
  useWatch,
  type FieldValues,
  type Path,
  type UseFormSetError,
} from "react-hook-form";
import { useContacts, useMeta, useOrganizations, useSave } from "../api/hooks";
import { ApiError } from "../api/client";
import type { Activity, Contact, Deal, Organization } from "../api/types";
import { todayISO, fromLocalInput, toLocalInput } from "../lib/dates";
import { defaultCloseDate, type Stage } from "../lib/pipeline";
import {
  activitySchema,
  contactSchema,
  dealSchema,
  organizationSchema,
  type ActivityForm,
  type ActivityOutput,
  type ContactForm,
  type ContactOutput,
  type DealForm,
  type DealOutput,
  type OrganizationForm,
  type OrganizationOutput,
} from "../lib/schemas";
import { Check } from "./Check";
import { Dialog } from "./Dialog";
import { Field, FormActions, FormError } from "./Field";

/** Shows a server error beside its field when it names one, otherwise above the buttons. */
function useServerError<T extends FieldValues>(setError: UseFormSetError<T>) {
  const [message, setMessage] = useState<string>();
  const handle = (error: unknown) => {
    if (error instanceof ApiError && Object.keys(error.fields).length) {
      for (const [field, text] of Object.entries(error.fields))
        setError(field as Path<T>, { message: text });
      setMessage(undefined);
    } else {
      setMessage(error instanceof Error ? error.message : "Something went wrong. Try again.");
    }
  };
  return { message, handle, clear: () => setMessage(undefined) };
}

function OrganizationOptions() {
  const orgs = useOrganizations();
  return (
    <>
      <option value="">Choose an organization</option>
      {orgs.data?.map((o) => (
        <option key={o.id} value={o.id}>
          {o.name}
        </option>
      ))}
    </>
  );
}

// ---- organization -----------------------------------------------------------

export function OrganizationDialog({
  organization,
  onClose,
  onSaved,
}: {
  organization?: Organization;
  onClose: () => void;
  onSaved?: (o: { id: number }) => void;
}) {
  const save = useSave<{ id: number }>("organizations");
  const form = useForm<OrganizationForm, unknown, OrganizationOutput>({
    resolver: zodResolver(organizationSchema),
    defaultValues: {
      name: organization?.name ?? "",
      website: organization?.website ?? "",
      industry: organization?.industry ?? "",
      notes: organization?.notes ?? "",
    },
  });
  const server = useServerError(form.setError);
  const { errors } = form.formState;

  const submit = form.handleSubmit((values) => {
    server.clear();
    save.mutate(
      { id: organization?.id, body: values as unknown as Record<string, unknown> },
      {
        onSuccess: (saved) => {
          onClose();
          onSaved?.(saved);
        },
        onError: server.handle,
      },
    );
  });

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={organization ? "Edit organization" : "Add organization"}
    >
      <form onSubmit={submit} noValidate className="space-y-3">
        <Field label="Name" error={errors.name?.message}>
          <input className="field-input" aria-invalid={!!errors.name} {...form.register("name")} />
        </Field>
        <Field label="Website" error={errors.website?.message}>
          <input
            className="field-input"
            aria-invalid={!!errors.website}
            placeholder="example.com"
            {...form.register("website")}
          />
        </Field>
        <Field label="Industry">
          <input className="field-input" {...form.register("industry")} />
        </Field>
        <Field label="Notes">
          <textarea rows={3} className="field-input" {...form.register("notes")} />
        </Field>
        <FormError message={server.message} />
        <FormActions onCancel={onClose} saving={save.isPending} />
      </form>
    </Dialog>
  );
}

// ---- contact ----------------------------------------------------------------

function contactDefaults(
  contact: Contact | undefined,
  organizationId: number | undefined,
): ContactForm {
  if (!contact) {
    return {
      first_name: "",
      last_name: "",
      organization_id: String(organizationId ?? ""),
      email: "",
      phone: "",
      job_title: "",
      status: "lead",
    };
  }
  return {
    first_name: contact.first_name,
    last_name: contact.last_name,
    organization_id: String(contact.organization_id),
    email: contact.email ?? "",
    phone: contact.phone ?? "",
    job_title: contact.job_title ?? "",
    status: contact.status,
  };
}

export function ContactDialog({
  contact,
  organizationId,
  onClose,
}: {
  contact?: Contact;
  organizationId?: number;
  onClose: () => void;
}) {
  const meta = useMeta();
  const save = useSave("contacts");
  const form = useForm<ContactForm, unknown, ContactOutput>({
    resolver: zodResolver(contactSchema),
    defaultValues: contactDefaults(contact, organizationId),
  });
  const server = useServerError(form.setError);
  const { errors } = form.formState;

  const submit = form.handleSubmit((values) => {
    server.clear();
    save.mutate(
      { id: contact?.id, body: values as unknown as Record<string, unknown> },
      { onSuccess: onClose, onError: server.handle },
    );
  });

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={contact ? "Edit contact" : "Add contact"}
    >
      <form onSubmit={submit} noValidate className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="First name" error={errors.first_name?.message}>
            <input
              className="field-input"
              aria-invalid={!!errors.first_name}
              {...form.register("first_name")}
            />
          </Field>
          <Field label="Last name" error={errors.last_name?.message}>
            <input
              className="field-input"
              aria-invalid={!!errors.last_name}
              {...form.register("last_name")}
            />
          </Field>
        </div>
        <Field label="Organization" error={errors.organization_id?.message}>
          <select
            className="field-input"
            aria-invalid={!!errors.organization_id}
            {...form.register("organization_id")}
          >
            <OrganizationOptions />
          </select>
        </Field>
        <Field label="Email" error={errors.email?.message}>
          <input
            type="email"
            className="field-input"
            aria-invalid={!!errors.email}
            {...form.register("email")}
          />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Phone">
            <input className="field-input" {...form.register("phone")} />
          </Field>
          <Field label="Job title">
            <input className="field-input" {...form.register("job_title")} />
          </Field>
        </div>
        <Field label="Status" error={errors.status?.message}>
          <select className="field-input" {...form.register("status")}>
            {meta.data?.contact_statuses.map((s) => (
              <option key={s} value={s}>
                {s[0].toUpperCase() + s.slice(1)}
              </option>
            ))}
          </select>
        </Field>
        <FormError message={server.message} />
        <FormActions onCancel={onClose} saving={save.isPending} />
      </form>
    </Dialog>
  );
}

// ---- deal -------------------------------------------------------------------

const NEW_STAGE: Stage = { id: "new", label: "New", probability: 10, open: true, order: 0 };

interface DealDefaultsInput {
  deal?: Deal;
  stage?: string;
  organizationId?: number;
  stages: Stage[];
  today: string;
}

function dealDefaults({ deal, stage, organizationId, stages, today }: DealDefaultsInput): DealForm {
  const stageId = deal?.stage ?? stage ?? "new";
  const info = stages.find((s) => s.id === stageId) ?? NEW_STAGE;
  return {
    ...dealRelationFields(deal, organizationId),
    stage: stageId,
    value: deal ? String(deal.value) : "",
    probability: String(deal?.probability ?? info.probability),
    close_date: deal ? deal.close_date : defaultCloseDate(info, today),
  };
}

function dealRelationFields(deal: Deal | undefined, organizationId: number | undefined) {
  return {
    name: deal?.name ?? "",
    organization_id: String(deal?.organization_id ?? organizationId ?? ""),
    contact_id: String(deal?.contact_id ?? ""),
  };
}

export function DealDialog({
  deal,
  stage,
  organizationId,
  onClose,
}: {
  deal?: Deal;
  stage?: string;
  organizationId?: number;
  onClose: () => void;
}) {
  const contacts = useContacts();
  const meta = useMeta();
  const save = useSave("deals");
  const stages = meta.data?.stages ?? [];
  const today = todayISO();

  const form = useForm<DealForm, unknown, DealOutput>({
    resolver: zodResolver(dealSchema),
    defaultValues: dealDefaults({ deal, stage, organizationId, stages, today }),
  });
  const server = useServerError(form.setError);
  const { errors } = form.formState;
  const orgId = useWatch({ control: form.control, name: "organization_id" });
  const orgContacts = useMemo(
    () => (contacts.data ?? []).filter((c) => String(c.organization_id) === orgId),
    [contacts.data, orgId],
  );

  // The default probability and close date only ever appear as a preview; the user can overwrite them.
  const onStageChange = (next: string) => {
    const info = stages.find((s) => s.id === next);
    if (!info) return;
    form.setValue("probability", String(info.probability));
    if (!info.open) form.setValue("close_date", today);
  };

  useEffect(() => {
    const current = form.getValues("contact_id");
    if (current && !orgContacts.some((c) => String(c.id) === current) && contacts.data)
      form.setValue("contact_id", "");
  }, [orgContacts, contacts.data, form]);

  const submit = form.handleSubmit((values) => {
    server.clear();
    save.mutate(
      { id: deal?.id, body: values as unknown as Record<string, unknown> },
      { onSuccess: onClose, onError: server.handle },
    );
  });

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()} title={deal ? "Edit deal" : "Add deal"}>
      <form onSubmit={submit} noValidate className="space-y-3">
        <Field label="Name" error={errors.name?.message}>
          <input className="field-input" aria-invalid={!!errors.name} {...form.register("name")} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Organization" error={errors.organization_id?.message}>
            <select
              className="field-input"
              aria-invalid={!!errors.organization_id}
              {...form.register("organization_id")}
            >
              <OrganizationOptions />
            </select>
          </Field>
          <Field label="Main contact" error={errors.contact_id?.message}>
            <select className="field-input" {...form.register("contact_id")}>
              <option value="">No main contact</option>
              {orgContacts.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Stage" error={errors.stage?.message}>
            <select
              className="field-input"
              {...form.register("stage", { onChange: (e) => onStageChange(e.target.value) })}
            >
              {stages.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Close date" error={errors.close_date?.message}>
            <input
              type="date"
              className="field-input"
              aria-invalid={!!errors.close_date}
              {...form.register("close_date")}
            />
          </Field>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Value (USD)" error={errors.value?.message}>
            <input
              inputMode="numeric"
              className="field-input font-mono"
              aria-invalid={!!errors.value}
              {...form.register("value")}
            />
          </Field>
          <Field label="Probability (%)" error={errors.probability?.message}>
            <input
              inputMode="numeric"
              className="field-input font-mono"
              aria-invalid={!!errors.probability}
              {...form.register("probability")}
            />
          </Field>
        </div>
        <FormError message={server.message} />
        <FormActions onCancel={onClose} saving={save.isPending} />
      </form>
    </Dialog>
  );
}

// ---- activity ---------------------------------------------------------------

function activityDefaults(activity: Activity | undefined): ActivityForm {
  if (!activity) {
    return {
      type: "note",
      description: "",
      occurred_at: toLocalInput(new Date().toISOString()),
      deal_id: "",
      follow_up_date: "",
      done: false,
    };
  }
  return {
    type: activity.type === "stage_change" ? "note" : activity.type,
    description: activity.description,
    occurred_at: toLocalInput(activity.occurred_at),
    deal_id: String(activity.deal_id ?? ""),
    follow_up_date: activity.follow_up_date ?? "",
    done: activity.done,
  };
}

/** A new activity belongs to the deal being viewed, or to the contact plus an optionally picked deal. */
function newActivityLinks(
  values: ActivityOutput,
  deal: { id: number } | undefined,
  contactId?: number,
) {
  if (deal) return { deal_id: deal.id };
  return values.deal_id
    ? { contact_id: contactId, deal_id: values.deal_id }
    : { contact_id: contactId };
}

export function ActivityDialog({
  activity,
  contactId,
  deal,
  contactDeals,
  onClose,
}: {
  activity?: Activity;
  contactId?: number;
  deal?: { id: number };
  contactDeals?: { id: number; name: string }[];
  onClose: () => void;
}) {
  const save = useSave("activities");
  const form = useForm<ActivityForm, unknown, ActivityOutput>({
    resolver: zodResolver(activitySchema),
    defaultValues: activityDefaults(activity),
  });
  const server = useServerError(form.setError);
  const { errors } = form.formState;
  const followUp = useWatch({ control: form.control, name: "follow_up_date" });
  const done = useWatch({ control: form.control, name: "done" });

  const showDealPicker = !activity && !deal && !!contactDeals?.length;

  const submit = form.handleSubmit((values) => {
    server.clear();
    const body = {
      type: values.type,
      description: values.description,
      occurred_at: fromLocalInput(values.occurred_at),
      follow_up_date: values.follow_up_date,
      done: values.follow_up_date ? values.done : false,
      ...(activity ? {} : newActivityLinks(values, deal, contactId)),
    };
    save.mutate({ id: activity?.id, body }, { onSuccess: onClose, onError: server.handle });
  });

  return (
    <Dialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={activity ? "Edit activity" : "Log activity"}
    >
      <form onSubmit={submit} noValidate className="space-y-3">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Type" error={errors.type?.message}>
            <select className="field-input" {...form.register("type")}>
              <option value="note">Note</option>
              <option value="call">Call</option>
              <option value="email">Email</option>
            </select>
          </Field>
          <Field label="When it happened" error={errors.occurred_at?.message}>
            <input
              type="datetime-local"
              className="field-input"
              {...form.register("occurred_at")}
            />
          </Field>
        </div>
        <Field label="Description" error={errors.description?.message}>
          <textarea
            rows={3}
            className="field-input"
            aria-invalid={!!errors.description}
            {...form.register("description")}
          />
        </Field>
        {showDealPicker ? (
          <Field label="Deal (optional)">
            <select className="field-input" {...form.register("deal_id")}>
              <option value="">No deal</option>
              {contactDeals?.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field label="Follow-up date (optional)" error={errors.follow_up_date?.message}>
          <input type="date" className="field-input" {...form.register("follow_up_date")} />
        </Field>
        {followUp ? (
          <div className="flex items-center gap-2">
            <Check
              id="activity-done"
              label="Done"
              checked={done}
              onChange={(v) => form.setValue("done", v)}
            />
            <label htmlFor="activity-done" className="text-sm text-ink">
              Done
            </label>
          </div>
        ) : null}
        <FormError message={server.message} />
        <FormActions
          onCancel={onClose}
          saving={save.isPending}
          submitLabel={activity ? "Save" : "Log activity"}
        />
      </form>
    </Dialog>
  );
}
