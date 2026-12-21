import { describe, expect, it } from "vitest";
import { authorLines } from "./author";

const ana = { id: "id-ana", email: "ana@example.com" };
const bo = { id: "id-bo", email: "bo@example.com" };

function record(created: { id: string; email: string } | null, updated = created) {
  return {
    created_by_id: created?.id ?? null,
    created_by_email: created?.email ?? null,
    updated_by_id: updated?.id ?? null,
    updated_by_email: updated?.email ?? null,
  };
}

describe("authorLines", () => {
  it("says who added a record", () => {
    expect(authorLines(record(ana))).toEqual(["Added by ana@example.com"]);
  });

  it("adds who last changed it when that is someone else", () => {
    expect(authorLines(record(ana, bo))).toEqual([
      "Added by ana@example.com",
      "Last changed by bo@example.com",
    ]);
  });

  it("says nothing more when the person who added it also changed it", () => {
    expect(authorLines(record(ana, { ...ana }))).toEqual(["Added by ana@example.com"]);
  });

  it("calls a record from the sample data that", () => {
    expect(authorLines(record(null))).toEqual(["Added by Sample data"]);
  });

  it("shows an edited sample record as added by Sample data and changed by the editor", () => {
    expect(authorLines(record(null, bo))).toEqual([
      "Added by Sample data",
      "Last changed by bo@example.com",
    ]);
  });
});
