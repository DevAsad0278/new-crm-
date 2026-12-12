import { describe, expect, it } from "vitest";
import { hasAllPermissions, hasAnyPermission, hasPermission, maskEmail, maskPhone } from "@/lib/permissions";

describe("permissions helpers", () => {
  it("supports exact, module-wildcard, and global wildcard permissions", () => {
    expect(hasPermission({ permissions: ["hr.employee.read"] }, "hr.employee.read")).toBe(true);
    expect(hasPermission({ permissions: ["hr.employee.read"] }, "hr.employee.create")).toBe(false);
    expect(hasPermission({ permissions: ["hr.*"] }, "hr.employee.create")).toBe(true);
    expect(hasPermission({ permissions: ["*"] }, "finance.invoice.export")).toBe(true);
    expect(hasPermission(null, "hr.employee.read")).toBe(false);
  });

  it("evaluates anyOf and allOf permission checks accurately", () => {
    const m = { permissions: ["crm.lead.read", "staff_tasks.task.create"] };
    expect(hasAnyPermission(m, ["crm.lead.assign", "crm.lead.read"])).toBe(true);
    expect(hasAllPermissions(m, ["crm.lead.read", "staff_tasks.task.create"])).toBe(true);
    expect(hasAllPermissions(m, ["crm.lead.read", "finance.read"])).toBe(false);
  });

  it("masks email and phone fields for privacy", () => {
    expect(maskEmail("alex.morgan@example.com")).toBe("al•••@example.com");
    expect(maskPhone("+44 7700 900321")).toBe("••• ••• 0321");
  });
});
