import { describe, expect, it } from "vitest";
import { getAccessibleModules, getEntitlement, isEntitlementUsable, MODULE_CATALOG } from "@/lib/entitlements";
import type { CurrentMembership, ModuleEntitlement } from "@/types/core";

describe("module entitlements", () => {
  it("includes all 9 specified modules in MODULE_CATALOG", () => {
    expect(MODULE_CATALOG).toHaveLength(9);
    const keys = MODULE_CATALOG.map((m) => m.key);
    expect(keys).toEqual(
      expect.arrayContaining([
        "hr",
        "payroll",
        "crm",
        "lms",
        "recruitment",
        "equipment",
        "reception",
        "staff_tasks",
        "finance",
      ])
    );
  });

  it("treats active, trialing, and past_due as usable, and suspended/expired/cancelled as unusable", () => {
    expect(isEntitlementUsable("active")).toBe(true);
    expect(isEntitlementUsable("trialing")).toBe(true);
    expect(isEntitlementUsable("past_due")).toBe(true);
    expect(isEntitlementUsable("suspended")).toBe(false);
    expect(isEntitlementUsable("expired")).toBe(false);
    expect(isEntitlementUsable("cancelled")).toBe(false);
  });

  it("filters accessible modules by BOTH entitlement and user permissions", () => {
    const entitlements: ModuleEntitlement[] = [
      { module: "hr", status: "active" },
      { module: "lms", status: "active" },
      { module: "payroll", status: "suspended" },
    ];
    const membership: CurrentMembership = {
      organizationId: "org_northstar",
      userId: "user_sara",
      roles: ["LMS Admin"],
      permissions: ["lms.*"],
    };
    const accessible = getAccessibleModules(entitlements, membership);
    expect(accessible.map((m) => m.key)).toEqual(["lms"]);
    expect(getEntitlement(entitlements, "crm")).toBeUndefined();
  });
});
