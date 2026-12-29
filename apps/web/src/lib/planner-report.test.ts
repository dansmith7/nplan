import { describe, expect, it } from "vitest";
import { readDayReport, storeReport } from "./planner-report";

describe("planner reports", () => {
  const report = { energy: 1, mood: 5, clarity: 8, sleepiness: 10 };
  it("preserves old scores and distinguishes an unset value from zero", () => {
    expect(storeReport(report)).toEqual(report);
    expect(readDayReport(report)).toEqual(report);
    expect(readDayReport({ ...report, energy: undefined })).toBeUndefined();
    expect(readDayReport({ ...report, mood: 11 })).toBeUndefined();
  });

  it("round trips zero locally and with the existing database constraint", () => {
    const updated = { ...report, mood: 0, sleepiness: 0 };
    const stored = storeReport(updated);
    expect(readDayReport(updated)).toEqual(updated);
    expect(stored.mood).toBe(1);
    expect(stored.sleepiness).toBe(1);
    expect(readDayReport(stored)).toEqual(updated);
    expect(readDayReport({ ...stored, mood: 8 })?.mood).toBe(8);
  });
});
