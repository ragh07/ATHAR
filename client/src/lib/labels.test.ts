import { describe, expect, it } from "vitest";
import { activityLabel, zoneLabel } from "./labels";

describe("report language labels", () => {
  it("renders stable workflow codes in Arabic and English", () => {
    expect(activityLabel("created", false)).toBe("تم إرسال البلاغ");
    expect(activityLabel("processing", true)).toBe("Treatment started");
    expect(activityLabel("resolved", true)).toBe("Treatment completed");
  });
  it("localizes older public labels and safely handles unknown codes", () => {
    expect(activityLabel("تم إرسال البلاغ", true)).toBe("Report submitted");
    expect(activityLabel("unknown", true)).toBe("Report updated");
    expect(activityLabel("__proto__", true)).toBe("Report updated");
  });
  it("translates curated areas and preserves a custom location", () => {
    expect(zoneLabel("ممرات المشاة", true)).toBe("Walking trails");
    expect(zoneLabel("ممرات المشاة", false)).toBe("ممرات المشاة");
    expect(zoneLabel("Trail B", true)).toBe("Trail B");
    expect(zoneLabel("__proto__", true)).toBe("__proto__");
  });
});
