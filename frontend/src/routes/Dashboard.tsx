import { Link } from "react-router-dom";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { useDashboard, useMeta, useToggleDone } from "../api/hooks";
import type { Dashboard, FollowUp } from "../api/types";
import { Check } from "../components/Check";
import { Money } from "../components/Money";
import { LoadError, Loading, PageTitle } from "../components/Shell";
import { ActivityIcon } from "../components/Timeline";
import { followUpLabel, formatMonth, relativeTime, todayISO } from "../lib/dates";
import { formatAxisMoney, formatMoney, formatPercent } from "../lib/money";
import { plural } from "../lib/text";

// Colours are CSS variables so the charts follow the light or dark mode with no JavaScript table.
const ACCENT = "var(--color-accent)";
const SERIES_2 = "var(--color-series-2)";
const GRID = "var(--color-hairline)";
const AXIS_LINE = "var(--color-line-pale)";
const AXIS = { fontSize: 12, fill: "var(--color-muted)", fontFamily: "Instrument Sans" } as const;

function Panel({
  title,
  sub,
  children,
  className = "",
}: {
  title: string;
  sub?: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`panel p-4 ${className}`} aria-label={title}>
      <h2 className="text-base">{title}</h2>
      {sub ? <p className="mb-2 text-[13px] text-muted">{sub}</p> : null}
      {children}
    </section>
  );
}

function Figures({ d }: { d: Dashboard }) {
  const items = [
    {
      label: "Open pipeline",
      value: <Money value={d.open_pipeline_value} />,
      note: plural(d.open_deal_count, "open deal"),
      id: "open-pipeline",
    },
    {
      label: "Expected revenue",
      value: <Money value={d.open_pipeline_expected} />,
      note: "Value times probability",
      id: "expected-revenue",
    },
    {
      label: "Won this month",
      value: <Money value={d.won_this_month.value} />,
      note: plural(d.won_this_month.count, "deal"),
      id: "won-this-month",
    },
    {
      label: "Late deals",
      value: <span className={d.late_deal_count > 0 ? "text-error" : ""}>{d.late_deal_count}</span>,
      note: "Open and past close date",
      id: "late-deals",
    },
  ];
  return (
    <div className="panel mb-3.5 grid grid-cols-4 py-3.5" aria-label="Key figures">
      {items.map((item, i) => (
        <div key={item.id} className={`px-5 ${i > 0 ? "border-l border-hairline" : ""}`}>
          <div className="text-[13px] text-muted">{item.label}</div>
          <div className="font-mono text-2xl font-medium text-ink" data-testid={item.id}>
            {item.value}
          </div>
          <div className="text-xs text-muted">{item.note}</div>
        </div>
      ))}
    </div>
  );
}

function Funnel({ d, labels }: { d: Dashboard; labels: Map<string, string> }) {
  const top = d.funnel[0]?.value || 1;
  const summary = d.funnel
    .map(
      (f) =>
        `${labels.get(f.stage)}: ${formatMoney(f.value)}, ${formatPercent(f.percent_of_new)} of New`,
    )
    .join(". ");
  return (
    <Panel
      title="Sales funnel"
      sub="How much value reaches each stage, and what share of New gets there"
    >
      <div
        role="img"
        aria-label={`Sales funnel. ${summary}`}
        className="mt-3 space-y-2.5"
        data-testid="funnel"
      >
        {d.funnel.map((f) => (
          <div
            key={f.stage}
            className="grid grid-cols-[96px_1fr_170px] items-center gap-3"
            data-testid={`funnel-${f.stage}`}
          >
            <span className="text-ink">{labels.get(f.stage)}</span>
            <div className="h-6 rounded-md bg-page">
              <div
                className="h-full rounded-md bg-accent"
                style={{ width: `${Math.max((f.value / top) * 100, f.value > 0 ? 2 : 0)}%` }}
              />
            </div>
            <span className="text-right font-mono text-[13px] text-ink">
              <Money value={f.value} compact />{" "}
              <span className="text-muted">· {formatPercent(f.percent_of_new)}</span>
            </span>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function RevenueChart({ d }: { d: Dashboard }) {
  const data = d.monthly_won.map((m) => ({ ...m, label: formatMonth(m.month, false) }));
  const last = data.length - 1;
  const total = d.monthly_won.reduce((s, m) => s + m.revenue_won, 0);
  return (
    <Panel title="Revenue won by month" sub="Last 12 months, in US dollars">
      <div
        role="img"
        aria-label={`Line chart of revenue won in each of the last 12 months. Total ${formatMoney(total)}. This month ${formatMoney(data[last]?.revenue_won ?? 0)}.`}
        data-testid="revenue-chart"
      >
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={data} margin={{ top: 22, right: 18, left: 4, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis
              dataKey="label"
              tick={AXIS}
              tickLine={false}
              axisLine={{ stroke: AXIS_LINE }}
              interval={1}
            />
            <YAxis
              tick={AXIS}
              tickLine={false}
              axisLine={false}
              tickFormatter={formatAxisMoney}
              width={52}
              label={{ value: "USD", angle: -90, position: "insideLeft", style: AXIS, offset: 4 }}
            />
            <Tooltip
              cursor={{ stroke: AXIS_LINE }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const m = payload[0].payload as Dashboard["monthly_won"][number];
                return (
                  <div className="panel px-3 py-2 text-sm text-ink">
                    {formatMonth(m.month)}: {formatMoney(m.revenue_won)} from{" "}
                    {plural(m.deals_won, "deal")}
                  </div>
                );
              }}
            />
            <Line
              type="linear"
              dataKey="revenue_won"
              stroke={ACCENT}
              strokeWidth={2.5}
              isAnimationActive={false}
              dot={(p: { cx?: number; cy?: number; index?: number; value?: number }) => {
                const key = `dot-${p.index}`;
                if (p.index !== last || p.cx === undefined || p.cy === undefined)
                  return <g key={key} />;
                return (
                  <g key={key}>
                    <circle cx={p.cx} cy={p.cy} r={5} fill={ACCENT} />
                    <text
                      x={p.cx}
                      y={p.cy - 12}
                      textAnchor="end"
                      style={{ ...AXIS, fill: "var(--color-accent-text)", fontWeight: 600 }}
                    >
                      {formatMoney(p.value ?? 0, { compact: true })}
                    </text>
                  </g>
                );
              }}
              activeDot={{ r: 5, fill: ACCENT }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

function CountChart({ d }: { d: Dashboard }) {
  const data = d.monthly_won.map((m) => ({ ...m, label: formatMonth(m.month, false) }));
  const total = d.monthly_won.reduce((s, m) => s + m.deals_won, 0);
  return (
    <Panel title="Deals won by month" sub="Number of deals, last 12 months">
      <div
        role="img"
        aria-label={`Bar chart of the number of deals won in each of the last 12 months. ${plural(total, "deal")} in total.`}
        data-testid="count-chart"
      >
        <ResponsiveContainer width="100%" height={220}>
          <BarChart data={data} margin={{ top: 22, right: 8, left: -14, bottom: 0 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis
              dataKey="label"
              tick={AXIS}
              tickLine={false}
              axisLine={{ stroke: AXIS_LINE }}
              interval={1}
            />
            <YAxis tick={AXIS} tickLine={false} axisLine={false} allowDecimals={false} />
            <Tooltip
              cursor={{ fill: "var(--color-page)" }}
              content={({ active, payload }) => {
                if (!active || !payload?.length) return null;
                const m = payload[0].payload as Dashboard["monthly_won"][number];
                return (
                  <div className="panel px-3 py-2 text-sm text-ink">
                    {formatMonth(m.month)}: {plural(m.deals_won, "deal")} won
                  </div>
                );
              }}
            />
            <Bar
              dataKey="deals_won"
              fill={ACCENT}
              radius={[3, 3, 0, 0]}
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </Panel>
  );
}

function ByStage({ d, labels }: { d: Dashboard; labels: Map<string, string> }) {
  const max = Math.max(...d.pipeline_by_stage.map((s) => s.value), 1);
  const summary = d.pipeline_by_stage
    .map(
      (s) => `${labels.get(s.stage)}: ${formatMoney(s.value)}, expected ${formatMoney(s.expected)}`,
    )
    .join(". ");
  return (
    <Panel
      title="Open pipeline by stage"
      sub="Value (larger bar) against expected revenue (smaller bar)"
    >
      <div
        role="img"
        aria-label={`Open pipeline by stage. ${summary}`}
        className="mt-2 grid grid-cols-2 gap-x-7 gap-y-4"
        data-testid="by-stage"
      >
        {d.pipeline_by_stage.map((s) => (
          <div key={s.stage}>
            <div className="flex items-baseline justify-between">
              <span className="font-semibold text-ink">{labels.get(s.stage)}</span>
              <Money value={s.value} compact className="font-mono text-[13px] text-ink" />
            </div>
            <div className="mt-1 h-2.5 rounded bg-page">
              <div
                className="h-full rounded"
                style={{ width: `${(s.value / max) * 100}%`, background: ACCENT }}
              />
            </div>
            <div className="mt-1 h-1.5 rounded bg-page">
              <div
                className="h-full rounded"
                style={{ width: `${(s.expected / max) * 100}%`, background: SERIES_2 }}
              />
            </div>
            <div className="mt-1 text-xs text-muted">
              Expected <Money value={s.expected} compact className="font-mono" /> ·{" "}
              {plural(s.deal_count, "deal")}
            </div>
          </div>
        ))}
      </div>
    </Panel>
  );
}

function About({
  a,
}: {
  a: {
    deal_id: number | null;
    deal_name: string | null;
    contact_id: number | null;
    contact_name: string | null;
  };
}) {
  if (a.deal_id)
    return (
      <Link className="link text-[13px]" to={`/deals/${a.deal_id}`}>
        {a.deal_name}
      </Link>
    );
  if (a.contact_id)
    return (
      <Link className="link text-[13px]" to={`/contacts/${a.contact_id}`}>
        {a.contact_name}
      </Link>
    );
  return null;
}

function FollowUps({ items }: { items: FollowUp[] }) {
  const toggle = useToggleDone();
  const today = todayISO();
  return (
    <Panel title="Follow-ups">
      {items.length === 0 ? (
        <p className="py-3 text-muted">No follow-ups due.</p>
      ) : (
        <ul className="divide-y divide-hairline" data-testid="follow-ups">
          {items.map((f) => {
            const overdue = f.follow_up_date! < today;
            return (
              <li key={f.id} className="flex items-start gap-3 py-2.5" data-testid="follow-up">
                <div className="pt-0.5">
                  <Check
                    checked={false}
                    label={`Mark done: ${f.description}`}
                    onChange={(done) => toggle.mutate({ id: f.id, done })}
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-ink">{f.description}</p>
                  <About a={f} />
                </div>
                <span
                  className={`flex-none text-right text-[13px] ${overdue ? "font-semibold text-error" : "text-muted"}`}
                >
                  {followUpLabel(f.follow_up_date!, today)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}

function Recent({ d }: { d: Dashboard }) {
  return (
    <Panel title="Recent activity">
      <ul className="divide-y divide-hairline" data-testid="recent-activity">
        {d.recent_activity.map((a) => (
          <li key={a.id} className="flex items-start gap-3 py-2.5">
            <ActivityIcon type={a.type} />
            <div className="min-w-0 flex-1">
              <p className="text-ink">{a.description}</p>
              <About a={a} />
            </div>
            <span className="flex-none text-[13px] text-muted">{relativeTime(a.occurred_at)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

export function DashboardPage() {
  const { data, error } = useDashboard();
  const meta = useMeta();
  if (error) return <LoadError message={error.message} />;
  if (!data || !meta.data) return <Loading />;
  const labels = new Map(meta.data.stages.map((s) => [s.id, s.label]));
  return (
    <>
      <PageTitle>Dashboard</PageTitle>
      <Figures d={data} />
      <div className="grid grid-cols-[minmax(0,1fr)_340px] items-start gap-3.5">
        <div className="grid gap-3.5">
          <Funnel d={data} labels={labels} />
          <div className="grid grid-cols-[1.5fr_1fr] gap-3.5">
            <RevenueChart d={data} />
            <CountChart d={data} />
          </div>
          <ByStage d={data} labels={labels} />
        </div>
        <div className="grid gap-3.5">
          <FollowUps items={data.follow_ups} />
          <Recent d={data} />
        </div>
      </div>
    </>
  );
}
