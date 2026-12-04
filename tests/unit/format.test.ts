import { describe, expect, it } from "vitest";
import { date, money, movementLabel } from "@/lib/format";

describe("money", () => {
  it("formats USD", () => {
    expect(money(13500)).toBe("$13,500.00");
    expect(money("85")).toBe("$85.00");
    expect(money(null)).toBe("$0.00");
  });
});

describe("date", () => {
  it("formats a date and shows a dash for empty values", () => {
    expect(date("2026-11-03T12:00:00Z")).toBe("Nov 3, 2026");
    expect(date(null)).toBe("—");
  });
});

describe("movementLabel", () => {
  it("hides the 'Standard' subtype", () => {
    expect(movementLabel({ moveType: "Automatic", moveSubType: "Standard" })).toBe("Automatic");
    expect(movementLabel({ moveType: "Automatic", moveSubType: "COSC Chronometer" })).toBe("Automatic · COSC Chronometer");
    expect(movementLabel({ moveType: "Quartz", moveSubType: null })).toBe("Quartz");
  });
});
