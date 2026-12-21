import { describe, expect, it } from "vitest";
import { initials } from "./initials";

describe("initials", () => {
  it("takes the first letters of the first two parts of the name", () => {
    expect(initials("ana.lopez@example.com")).toBe("AL");
  });

  it("takes the first two letters when there is one part", () => {
    expect(initials("ana@example.com")).toBe("AN");
  });

  it("splits at dots, dashes and underscores", () => {
    expect(initials("ana-lopez@example.com")).toBe("AL");
    expect(initials("ana_lopez@example.com")).toBe("AL");
    expect(initials("ana.maria.lopez@example.com")).toBe("AM");
  });

  it("copes with a short or odd name", () => {
    expect(initials("a@example.com")).toBe("A");
    expect(initials("..-@example.com")).toBe("?");
    expect(initials("@example.com")).toBe("?");
    expect(initials("")).toBe("?");
    expect(initials("no-at-sign")).toBe("NA");
  });

  it("is in capitals and handles letters outside the basic alphabet", () => {
    expect(initials("élodie.zoë@example.com")).toBe("ÉZ");
  });
});
