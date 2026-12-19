import { z } from "zod";

/** Form schemas. Every form field is text; each schema checks it and returns the API payload. */

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const URL_SHAPE = /^(https?:\/\/)?[^\s/.]+(\.[^\s/.]+)+(\/\S*)?$/i;

const optionalText = z.string().transform((v) => v.trim() || null);
const requiredText = (message: string) => z.string().trim().min(1, message);

export const organizationSchema = z.object({
  name: requiredText("Enter a name."),
  website: z
    .string()
    .trim()
    .refine((v) => v === "" || URL_SHAPE.test(v), "Enter a website address such as example.com.")
    .transform((v) => v || null),
  industry: optionalText,
  notes: optionalText,
});

export const contactSchema = z.object({
  first_name: requiredText("Enter a first name."),
  last_name: requiredText("Enter a last name."),
  organization_id: z.string().min(1, "Choose an organization.").transform(Number),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || EMAIL.test(v), "Enter an email address such as name@example.com.")
    .transform((v) => v || null),
  phone: optionalText,
  job_title: optionalText,
  status: z.enum(["lead", "qualified", "customer"], "Choose a status."),
});

const isDate = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v));

export const dealSchema = z.object({
  name: requiredText("Enter a name."),
  organization_id: z.string().min(1, "Choose an organization.").transform(Number),
  contact_id: z.string().transform((v) => (v === "" ? null : Number(v))),
  stage: z.string().min(1, "Choose a stage."),
  value: z
    .string()
    .trim()
    .refine(
      (v) => v !== "" && Number.isInteger(Number(v)) && Number(v) >= 0,
      "Enter a value of 0 or more.",
    )
    .transform(Number),
  probability: z
    .string()
    .trim()
    .refine(
      (v) => v !== "" && Number.isInteger(Number(v)) && Number(v) >= 0 && Number(v) <= 100,
      "Enter a probability from 0 to 100.",
    )
    .transform(Number),
  close_date: z.string().refine(isDate, "Enter a close date."),
});

export const activitySchema = z.object({
  type: z.enum(["note", "call", "email"], "Choose a type."),
  description: requiredText("Enter a description."),
  occurred_at: z.string().min(1, "Enter when it happened."),
  deal_id: z.string().transform((v) => (v === "" ? null : Number(v))),
  follow_up_date: z
    .string()
    .refine((v) => v === "" || isDate(v), "Enter a valid follow-up date.")
    .transform((v) => v || null),
  done: z.boolean(),
});

export type OrganizationForm = z.input<typeof organizationSchema>;
export type ContactForm = z.input<typeof contactSchema>;
export type DealForm = z.input<typeof dealSchema>;
export type ActivityForm = z.input<typeof activitySchema>;
export type OrganizationOutput = z.output<typeof organizationSchema>;
export type ContactOutput = z.output<typeof contactSchema>;
export type DealOutput = z.output<typeof dealSchema>;
export type ActivityOutput = z.output<typeof activitySchema>;
