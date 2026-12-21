import type { Stage } from "../lib/pipeline";

export type { Stage };
export type ContactStatus = "lead" | "qualified" | "customer";
export type ActivityType = "note" | "call" | "email" | "stage_change";

/** Who added and who last changed a record. All null for the sample data. */
export interface Authored {
  created_by_id: string | null;
  created_by_email: string | null;
  updated_by_id: string | null;
  updated_by_email: string | null;
}

export interface Meta {
  stages: Stage[];
  contact_statuses: ContactStatus[];
  activity_types: ActivityType[];
}

export interface Activity extends Authored {
  id: number;
  type: ActivityType;
  contact_id: number | null;
  contact_name: string | null;
  deal_id: number | null;
  deal_name: string | null;
  description: string;
  occurred_at: string;
  follow_up_date: string | null;
  done: boolean;
}

export interface Deal extends Authored {
  id: number;
  name: string;
  organization_id: number;
  organization_name: string;
  contact_id: number | null;
  contact_name: string | null;
  stage: string;
  value: number;
  probability: number;
  expected_revenue: number;
  close_date: string;
  position: number;
  is_late: boolean;
  created_at: string;
}

export interface DealDetail extends Deal {
  timeline: Activity[];
}

export interface Contact extends Authored {
  id: number;
  organization_id: number;
  organization_name: string;
  first_name: string;
  last_name: string;
  name: string;
  email: string | null;
  phone: string | null;
  job_title: string | null;
  status: ContactStatus;
  created_at: string;
}

export interface ContactDetail extends Contact {
  deals: Deal[];
  timeline: Activity[];
}

export interface Organization extends Authored {
  id: number;
  name: string;
  website: string | null;
  industry: string | null;
  notes: string | null;
  contact_count: number;
  open_deal_count: number;
}

export interface OrganizationDetail extends Organization {
  contacts: Contact[];
  deals: Deal[];
}

export interface FollowUp extends Activity {
  overdue: boolean;
  days_overdue: number;
}

export interface Dashboard {
  open_pipeline_value: number;
  open_pipeline_expected: number;
  open_deal_count: number;
  won_this_month: { count: number; value: number };
  late_deal_count: number;
  monthly_won: { month: string; deals_won: number; revenue_won: number }[];
  funnel: { stage: string; value: number; deal_count: number; percent_of_new: number }[];
  pipeline_by_stage: { stage: string; value: number; expected: number; deal_count: number }[];
  recent_activity: Activity[];
  follow_ups: FollowUp[];
}
