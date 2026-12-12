import { describe, expect, it } from "vitest";
import { formatCurrency, formatDate, formatPercent } from "@/lib/formatting";

describe("tenant localization formatting", () => {
  it("formats USD and GBP currency cleanly", () => {
    expect(formatCurrency(15140, "USD", "en-US")).toBe("$15,140");
    expect(formatCurrency(42000, "GBP", "en-GB")).toBe("£42,000");
  });

  it("formats ISO dates and percentages", () => {
    expect(formatDate("2026-12-12", "yyyy-MM-dd")).toBe("2026-12-12");
    expect(formatDate(undefined)).toBe("—");
    expect(formatPercent(72.4)).toBe("72%");
  });
});
