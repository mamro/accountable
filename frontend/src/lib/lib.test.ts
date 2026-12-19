import { describe, expect, it } from "vitest";
import {
  addDays,
  daysBetween,
  followUpLabel,
  formatDate,
  formatMonth,
  relativeTime,
  todayISO,
} from "./dates";
import { formatAxisMoney, formatMoney, formatPercent, moneyParts } from "./money";
import {
  applyMove,
  columnDeals,
  columnTotals,
  defaultCloseDate,
  isLate,
  openTotals,
  totalsOf,
  type DealLike,
  type Stage,
} from "./pipeline";
import { activitySchema, contactSchema, dealSchema, organizationSchema } from "./schemas";
import { compareValues, rowMatches, sortRows } from "./table";
import { describeDelete } from "./text";

const STAGES: Stage[] = [
  { id: "new", label: "New", probability: 10, open: true, order: 0 },
  { id: "qualified", label: "Qualified", probability: 25, open: true, order: 1 },
  { id: "proposal", label: "Proposal", probability: 50, open: true, order: 2 },
  { id: "negotiation", label: "Negotiation", probability: 75, open: true, order: 3 },
  { id: "won", label: "Won", probability: 100, open: false, order: 4 },
  { id: "lost", label: "Lost", probability: 0, open: false, order: 5 },
];

const deal = (
  id: number,
  stage: string,
  position: number,
  value = 1000,
  probability = 10,
  close = "2026-07-01",
): DealLike => ({
  id,
  stage,
  position,
  value,
  probability,
  close_date: close,
});

describe("money", () => {
  it("writes the currency after every amount", () => {
    expect(formatMoney(48000)).toBe("$48,000 USD");
    expect(formatMoney(0)).toBe("$0 USD");
    expect(formatMoney(1234567)).toBe("$1,234,567 USD");
  });
  it("has a compact form", () => {
    expect(formatMoney(48000, { compact: true })).toBe("$48K USD");
    expect(formatMoney(4200, { compact: true })).toBe("$4.2K USD");
    expect(formatMoney(950, { compact: true })).toBe("$950 USD");
    expect(formatMoney(1_250_000, { compact: true })).toBe("$1.3M USD");
    expect(formatMoney(999_999, { compact: true })).toBe("$1M USD");
  });
  it("rounds once for display and splits into parts", () => {
    expect(moneyParts(400.6)).toEqual({ amount: "$401", currency: "USD" });
    expect(formatAxisMoney(60000)).toBe("$60K");
    expect(formatPercent(82.4)).toBe("82%");
  });
});

describe("dates", () => {
  it("formats local dates and months", () => {
    expect(todayISO(new Date(2026, 5, 5, 23, 59))).toBe("2026-06-05");
    expect(formatDate("2026-03-09")).toBe("Mar 9, 2026");
    expect(formatMonth("2026-03")).toBe("March 2026");
    expect(formatMonth("2026-03", false)).toBe("Mar");
  });
  it("adds days across month and year ends", () => {
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(addDays("2026-03-01", -1)).toBe("2026-02-28");
    expect(daysBetween("2026-06-01", "2026-06-15")).toBe(14);
  });
  it("labels follow-ups", () => {
    expect(followUpLabel("2026-06-15", "2026-06-15")).toBe("Due today");
    expect(followUpLabel("2026-06-17", "2026-06-15")).toBe("Due in 2 days");
    expect(followUpLabel("2026-06-14", "2026-06-15")).toBe("1 day overdue");
    expect(followUpLabel("2026-06-12", "2026-06-15")).toBe("3 days overdue");
  });
  it("gives relative times", () => {
    const now = new Date(2026, 5, 15, 12, 0, 0);
    expect(relativeTime(new Date(2026, 5, 15, 9, 0, 0).toISOString(), now)).toBe("3 hours ago");
    expect(relativeTime(new Date(2026, 5, 14, 9, 0, 0).toISOString(), now)).toBe("Yesterday");
    expect(relativeTime(new Date(2026, 5, 10, 9, 0, 0).toISOString(), now)).toBe("5 days ago");
  });
});

describe("late check and totals", () => {
  it("treats closing today as not late and closed deals as never late", () => {
    expect(isLate(deal(1, "new", 0, 1, 10, "2026-06-14"), "2026-06-15", STAGES)).toBe(true);
    expect(isLate(deal(1, "new", 0, 1, 10, "2026-06-15"), "2026-06-15", STAGES)).toBe(false);
    expect(isLate(deal(1, "won", 0, 1, 100, "2026-01-01"), "2026-06-15", STAGES)).toBe(false);
    expect(isLate(deal(1, "lost", 0, 1, 0, "2026-01-01"), "2026-06-15", STAGES)).toBe(false);
  });
  it("sums open pipeline and expected revenue without rounding early", () => {
    const deals = [
      deal(1, "new", 0, 1001, 10),
      deal(2, "proposal", 0, 2000, 50),
      deal(3, "won", 0, 5000, 100),
      deal(4, "lost", 0, 9000, 0),
    ];
    const t = openTotals(deals, STAGES);
    expect(t.count).toBe(2);
    expect(t.value).toBe(3001);
    expect(t.expected).toBeCloseTo(1100.1);
    expect(totalsOf(deals).value).toBe(17001);
  });
  it("column totals treat Won as fully expected and Lost as none", () => {
    const deals = [
      deal(1, "won", 0, 5000, 90),
      deal(2, "lost", 0, 3000, 20),
      deal(3, "new", 0, 100, 10),
    ];
    expect(columnTotals(deals, "won").expected).toBe(5000);
    expect(columnTotals(deals, "lost").expected).toBe(0);
    expect(columnTotals(deals, "new")).toEqual({ count: 1, value: 100, expected: 10 });
  });
  it("offers a close date for new deals by stage", () => {
    expect(defaultCloseDate(STAGES[0], "2026-06-15")).toBe("2026-07-15");
    expect(defaultCloseDate(STAGES[4], "2026-06-15")).toBe("2026-06-15");
  });
});

describe("table sort and search", () => {
  it("compares numbers by size, text ignoring case, empty last", () => {
    expect(compareValues(9, 10)).toBeLessThan(0);
    expect(compareValues("apple", "Banana")).toBeLessThan(0);
    expect(compareValues(null, "a")).toBeGreaterThan(0);
    expect(compareValues("", 3)).toBeGreaterThan(0);
  });
  it("sorts both ways and keeps empty values last", () => {
    const rows = [{ n: "b" }, { n: "" }, { n: "A" }, { n: "c" }];
    expect(sortRows(rows, (r) => r.n, "asc").map((r) => r.n)).toEqual(["A", "b", "c", ""]);
    expect(sortRows(rows, (r) => r.n, "desc").map((r) => r.n)).toEqual(["c", "b", "A", ""]);
  });
  it("is stable for equal values", () => {
    const rows = [
      { k: 1, id: "x" },
      { k: 1, id: "y" },
      { k: 0, id: "z" },
    ];
    expect(sortRows(rows, (r) => r.k, "asc").map((r) => r.id)).toEqual(["z", "x", "y"]);
  });
  it("searches every word across all cells, ignoring case", () => {
    const cells = ["Northwind Logistics", "Logistics", 4, null];
    expect(rowMatches(cells, "north log")).toBe(true);
    expect(rowMatches(cells, "NORTHWIND")).toBe(true);
    expect(rowMatches(cells, "north retail")).toBe(false);
    expect(rowMatches(cells, "  ")).toBe(true);
  });
});

describe("form validation messages", () => {
  const message = (
    result: {
      success: boolean;
      error?: { issues: { path: PropertyKey[]; message: string }[] };
    },
    field: string,
  ) => result.error?.issues.find((i) => i.path[0] === field)?.message;

  it("organization", () => {
    const bad = organizationSchema.safeParse({
      name: " ",
      website: "nope",
      industry: "",
      notes: "",
    });
    expect(message(bad, "name")).toBe("Enter a name.");
    expect(message(bad, "website")).toBe("Enter a website address such as example.com.");
    const ok = organizationSchema.parse({ name: " Acme ", website: "", industry: "", notes: "x" });
    expect(ok).toEqual({ name: "Acme", website: null, industry: null, notes: "x" });
  });
  it("contact", () => {
    const bad = contactSchema.safeParse({
      first_name: "",
      last_name: "",
      organization_id: "",
      email: "x@",
      phone: "",
      job_title: "",
      status: "lead",
    });
    expect(message(bad, "first_name")).toBe("Enter a first name.");
    expect(message(bad, "last_name")).toBe("Enter a last name.");
    expect(message(bad, "organization_id")).toBe("Choose an organization.");
    expect(message(bad, "email")).toBe("Enter an email address such as name@example.com.");
    const ok = contactSchema.parse({
      first_name: "A",
      last_name: "B",
      organization_id: "3",
      email: "",
      phone: "",
      job_title: "",
      status: "lead",
    });
    expect(ok.organization_id).toBe(3);
  });
  it("deal", () => {
    const base = {
      name: "D",
      organization_id: "1",
      contact_id: "",
      stage: "new",
      value: "10",
      probability: "10",
      close_date: "2026-07-01",
    };
    expect(message(dealSchema.safeParse({ ...base, value: "-5" }), "value")).toBe(
      "Enter a value of 0 or more.",
    );
    expect(message(dealSchema.safeParse({ ...base, value: "" }), "value")).toBe(
      "Enter a value of 0 or more.",
    );
    expect(message(dealSchema.safeParse({ ...base, probability: "101" }), "probability")).toBe(
      "Enter a probability from 0 to 100.",
    );
    expect(message(dealSchema.safeParse({ ...base, close_date: "" }), "close_date")).toBe(
      "Enter a close date.",
    );
    expect(dealSchema.parse(base)).toMatchObject({
      value: 10,
      contact_id: null,
      organization_id: 1,
    });
  });
  it("activity", () => {
    const base = {
      type: "note",
      description: "x",
      occurred_at: "2026-06-15T10:00",
      deal_id: "",
      follow_up_date: "",
      done: false,
    };
    expect(message(activitySchema.safeParse({ ...base, description: "" }), "description")).toBe(
      "Enter a description.",
    );
    expect(activitySchema.parse({ ...base, follow_up_date: "2026-06-20" }).follow_up_date).toBe(
      "2026-06-20",
    );
  });
});

describe("delete confirmation text", () => {
  it("lists what goes with an organization", () => {
    expect(
      describeDelete("organization", "Northwind", { contacts: 4, deals: 6, activities: 19 }),
    ).toBe("Deleting Northwind also deletes 4 contacts, 6 deals and 19 activities.");
  });
  it("says when nothing else goes", () => {
    expect(describeDelete("deal", "Pilot", { deals: 1, activities: 0 })).toBe(
      "Deleting Pilot does not delete anything else.",
    );
  });
  it("explains what a contact delete keeps", () => {
    const text = describeDelete("contact", "Ann Lee", {
      activities: 1,
      unlink_activities: 2,
      unlink_deals: 1,
    });
    expect(text).toContain("also deletes 1 activity.");
    expect(text).toContain("2 activities on deals will stay on the deal.");
    expect(text).toContain("1 deal will have no main contact.");
  });
});

describe("pipeline reorder logic", () => {
  const board = () => [
    deal(1, "new", 0, 100, 10),
    deal(2, "new", 1, 200, 10),
    deal(3, "new", 2, 300, 10),
    deal(4, "qualified", 0, 400, 25),
    deal(5, "qualified", 1, 500, 25),
  ];
  const ids = (deals: DealLike[], stage: string) => columnDeals(deals, stage).map((d) => d.id);

  it("moves within a column without touching probability or close date", () => {
    const after = applyMove(board(), 3, "new", 0, STAGES, "2026-06-15");
    expect(ids(after, "new")).toEqual([3, 1, 2]);
    expect(columnDeals(after, "new").map((d) => d.position)).toEqual([0, 1, 2]);
    expect(after.find((d) => d.id === 3)).toMatchObject({
      probability: 10,
      close_date: "2026-07-01",
    });
    expect(ids(after, "qualified")).toEqual([4, 5]);
  });
  it("moves down within a column", () => {
    expect(ids(applyMove(board(), 1, "new", 2, STAGES, "2026-06-15"), "new")).toEqual([2, 3, 1]);
  });
  it("moves to another column at the dropped place, resets probability and renumbers both", () => {
    const after = applyMove(board(), 2, "qualified", 1, STAGES, "2026-06-15");
    expect(ids(after, "qualified")).toEqual([4, 2, 5]);
    expect(ids(after, "new")).toEqual([1, 3]);
    expect(columnDeals(after, "new").map((d) => d.position)).toEqual([0, 1]);
    expect(after.find((d) => d.id === 2)).toMatchObject({
      stage: "qualified",
      probability: 25,
      position: 1,
    });
  });
  it("sets the close date to today on Won and Lost only", () => {
    const won = applyMove(board(), 1, "won", 0, STAGES, "2026-06-15").find((d) => d.id === 1);
    expect(won).toMatchObject({ probability: 100, close_date: "2026-06-15" });
    const open = applyMove(board(), 1, "qualified", 0, STAGES, "2026-06-15").find(
      (d) => d.id === 1,
    );
    expect(open?.close_date).toBe("2026-07-01");
  });
  it("clamps the drop index and ignores unknown deals", () => {
    expect(ids(applyMove(board(), 1, "qualified", 99, STAGES, "2026-06-15"), "qualified")).toEqual([
      4, 5, 1,
    ]);
    const b = board();
    expect(applyMove(b, 99, "new", 0, STAGES, "2026-06-15")).toBe(b);
  });
  it("changes the column totals and the open totals at once", () => {
    const before = openTotals(board(), STAGES);
    const after = applyMove(board(), 2, "won", 0, STAGES, "2026-06-15");
    expect(columnTotals(after, "new").value).toBe(400);
    expect(columnTotals(after, "won")).toEqual({ count: 1, value: 200, expected: 200 });
    expect(openTotals(after, STAGES).value).toBe(before.value - 200);
  });
  it("does not change the input list", () => {
    const original = board();
    applyMove(original, 3, "qualified", 0, STAGES, "2026-06-15");
    expect(original.map((d) => d.stage)).toEqual(["new", "new", "new", "qualified", "qualified"]);
  });
});

describe("drop place", () => {
  it("counts the cards whose middle is above the drop point", async () => {
    const { dropIndex } = await import("./pipeline");
    expect(dropIndex([100, 200, 300], 50)).toBe(0);
    expect(dropIndex([100, 200, 300], 250)).toBe(2);
    expect(dropIndex([100, 200, 300], 999)).toBe(3);
    expect(dropIndex([], 10)).toBe(0);
  });
});
