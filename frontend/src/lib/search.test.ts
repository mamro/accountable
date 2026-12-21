import { describe, expect, it } from "vitest";
import {
  announcement,
  flattenRows,
  moveHighlight,
  nothingMatches,
  searchGroups,
  type SearchResults,
} from "./search";

const results: SearchResults = {
  organizations: [{ id: 1, name: "Northwind Logistics" }],
  contacts: [
    { id: 4, name: "Nora Quinn", organization_name: "Northwind Logistics" },
    { id: 5, name: "Noel Park", organization_name: "Brightleaf" },
  ],
  deals: [{ id: 9, name: "North depot", organization_name: "Northwind Logistics" }],
};

describe("searchGroups", () => {
  it("orders the groups organizations, contacts, deals, each with its link", () => {
    const groups = searchGroups(results);
    expect(groups.map((g) => g.heading)).toEqual(["Organizations", "Contacts", "Deals"]);
    expect(groups.map((g) => g.rows.map((r) => r.to))).toEqual([
      ["/organizations/1"],
      ["/contacts/4", "/contacts/5"],
      ["/deals/9"],
    ]);
  });

  it("shows the organization under a contact or deal, and nothing under an organization", () => {
    const [orgs, contacts, deals] = searchGroups(results);
    expect(orgs.rows[0].detail).toBeNull();
    expect(contacts.rows[0].detail).toBe("Northwind Logistics");
    expect(deals.rows[0].detail).toBe("Northwind Logistics");
  });

  it("hides a group with no matches", () => {
    const groups = searchGroups({ ...results, organizations: [], deals: [] });
    expect(groups.map((g) => g.heading)).toEqual(["Contacts"]);
  });

  it("is empty when nothing matches", () => {
    expect(searchGroups({ organizations: [], contacts: [], deals: [] })).toEqual([]);
  });

  it("gives every row a different key, even when ids repeat across groups", () => {
    const rows = flattenRows(
      searchGroups({
        organizations: [{ id: 1, name: "A" }],
        contacts: [{ id: 1, name: "B", organization_name: "A" }],
        deals: [{ id: 1, name: "C", organization_name: "A" }],
      }),
    );
    expect(new Set(rows.map((r) => r.key)).size).toBe(3);
  });
});

describe("moveHighlight", () => {
  it("starts at the first row going down and the last row going up", () => {
    expect(moveHighlight(-1, 1, 4)).toBe(0);
    expect(moveHighlight(-1, -1, 4)).toBe(3);
  });

  it("walks across groups, because the rows are one flat list", () => {
    const rows = flattenRows(searchGroups(results));
    let at = -1;
    const seen = [];
    for (let i = 0; i < rows.length; i++) {
      at = moveHighlight(at, 1, rows.length);
      seen.push(rows[at].group);
    }
    expect(seen).toEqual(["Organizations", "Contacts", "Contacts", "Deals"]);
  });

  it("wraps at both ends", () => {
    expect(moveHighlight(3, 1, 4)).toBe(0);
    expect(moveHighlight(0, -1, 4)).toBe(3);
  });

  it("highlights nothing when there are no rows", () => {
    expect(moveHighlight(-1, 1, 0)).toBe(-1);
  });
});

describe("texts", () => {
  it("says what was typed when nothing matches", () => {
    expect(nothingMatches("zzz")).toBe("Nothing matches “zzz”");
  });

  it("announces the count and the highlighted row", () => {
    const rows = flattenRows(searchGroups(results));
    expect(announcement(rows, -1)).toBe("4 results");
    expect(announcement(rows, 1)).toBe("4 results. Contact: Nora Quinn");
    expect(announcement(rows.slice(0, 1), 0)).toBe("1 result. Organization: Northwind Logistics");
  });
});
