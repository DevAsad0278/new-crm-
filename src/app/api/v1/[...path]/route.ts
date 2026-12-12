import { NextRequest, NextResponse } from "next/server";
import { appendAuditEvent, getDemoStore, type DemoStore } from "@/mocks/store";
import { getEntitlement, isEntitlementUsable, MODULE_CATALOG } from "@/lib/entitlements";
import { hasPermission } from "@/lib/permissions";
import type { ApiErrorCode, CurrentMembership, ModuleKey, OrganizationSummary, SessionUser } from "@/types/core";

const SESSION_COOKIE = "mw_session";

function jsonError(status: number, code: ApiErrorCode, message: string, fieldErrors?: Record<string, string>) {
  return NextResponse.json(
    { code, message, fieldErrors, correlationId: `corr_${Math.random().toString(36).slice(2, 10)}` },
    { status }
  );
}

function resolveSessionUser(req: NextRequest, store: DemoStore): (SessionUser & { demoCategory: string }) | null {
  const cookieUserId = req.cookies.get(SESSION_COOKIE)?.value;
  if (!cookieUserId) {
    return null;
  }
  return store.users.find((u) => u.id === cookieUserId) ?? null;
}

function getSimulationMode(req: NextRequest): "normal" | "empty" | "error" {
  const header = req.headers.get("x-demo-state");
  if (header === "empty" || header === "error") return header;
  return "normal";
}

function resolveOrg(store: DemoStore, orgIdOrSlug: string): OrganizationSummary | undefined {
  return store.organizations.find((o) => o.id === orgIdOrSlug || o.slug === orgIdOrSlug);
}

function resolveMembership(
  store: DemoStore,
  user: SessionUser,
  orgId: string
): CurrentMembership | null {
  const key = `${user.id}:${orgId}`;
  if (store.memberships[key]) return store.memberships[key];
  const membershipRow = user.memberships.find((m) => m.organizationId === orgId);
  if (!membershipRow) return null;
  return {
    organizationId: orgId,
    userId: user.id,
    roles: membershipRow.roles,
    permissions: membershipRow.roles.includes("Organization Owner") ? ["*"] : ["workspace.people.read"],
  };
}

function enforceModuleAndPermission(
  store: DemoStore,
  org: OrganizationSummary,
  membership: CurrentMembership,
  moduleKey: ModuleKey,
  requiredPermission: string
): NextResponse | null {
  if (org.status === "suspended") {
    return jsonError(403, "TENANT_SUSPENDED", "This organization workspace is currently suspended.");
  }
  const sub = store.subscriptions[org.id];
  const ent = getEntitlement(sub?.modules ?? [], moduleKey);
  if (!ent) {
    return jsonError(403, "MODULE_NOT_SUBSCRIBED", `The ${moduleKey} module is not part of this organization's subscription.`);
  }
  if (!isEntitlementUsable(ent.status)) {
    return jsonError(403, "MODULE_SUSPENDED", `The ${moduleKey} module entitlement is currently ${ent.status}.`);
  }
  if (!hasPermission(membership, requiredPermission)) {
    return jsonError(403, "ACCESS_DENIED", "You do not have permission to perform this action.");
  }
  return null;
}

async function parseJson<T>(req: NextRequest): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

function withSessionCookie(res: NextResponse, userId: string): NextResponse {
  res.cookies.set(SESSION_COOKIE, userId, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
  return res;
}

async function handleRequest(req: NextRequest, { params }: { params: Promise<{ path: string[] }> }) {
  if (process.env.NEXT_PUBLIC_DEMO_MODE !== "true") {
    return jsonError(
      503,
      "SERVER_ERROR",
      "Demo API handler is disabled because NEXT_PUBLIC_DEMO_MODE is not enabled."
    );
  }

  const { path } = await params;
  const route = `/${path.join("/")}`;
  const method = req.method.toUpperCase();
  const store = getDemoStore();

  // Optional demo error simulation on GET data routes
  const sim = getSimulationMode(req);
  if (sim === "error" && method === "GET" && !route.startsWith("/auth") && route !== "/me") {
    return jsonError(500, "SERVER_ERROR", "Simulated API service failure for verification.");
  }

  // ---------------- AUTH ROUTES ----------------
  if (route === "/auth/demo-accounts" && method === "GET") {
    return NextResponse.json({
      accounts: store.users.map((u) => ({
        id: u.id,
        name: u.name,
        email: u.email,
        title: u.title,
        avatarInitials: u.avatarInitials,
        isPlatformAdmin: u.isPlatformAdmin,
        demoCategory: u.demoCategory,
        memberships: u.memberships,
      })),
    });
  }

  if (route === "/auth/sign-in" && method === "POST") {
    const body = await parseJson<{ email?: string; password?: string; demoUserId?: string }>(req);
    if (!body) return jsonError(400, "VALIDATION_ERROR", "Invalid request payload.");

    if (body.demoUserId) {
      const target = store.users.find((u) => u.id === body.demoUserId);
      if (!target) return jsonError(401, "UNAUTHENTICATED", "Demo account not found.");
      const res = NextResponse.json({ user: target });
      return withSessionCookie(res, target.id);
    }

    const email = (body.email ?? "").trim().toLowerCase();
    const password = body.password ?? "";
    if (!email || !password) {
      return jsonError(400, "VALIDATION_ERROR", "Email and password are required.", {
        email: !email ? "Email is required." : "",
        password: !password ? "Password is required." : "",
      });
    }
    const matched = store.users.find((u) => u.email.toLowerCase() === email);
    if (!matched || password.length < 4) {
      return jsonError(401, "UNAUTHENTICATED", "Invalid email or password.");
    }
    const res = NextResponse.json({ user: matched });
    return withSessionCookie(res, matched.id);
  }

  if (route === "/auth/sign-out" && method === "POST") {
    const res = NextResponse.json({ ok: true });
    res.cookies.delete(SESSION_COOKIE);
    return res;
  }

  if (route === "/auth/forgot-password" && method === "POST") {
    return NextResponse.json({
      ok: true,
      message: "If an account exists for that email address, reset instructions have been sent.",
    });
  }

  if (route === "/auth/reset-password" && method === "POST") {
    const body = await parseJson<{ token?: string; password?: string }>(req);
    if (body?.token === "expired") {
      return jsonError(400, "VALIDATION_ERROR", "This password reset link has expired or was already used.");
    }
    return NextResponse.json({ ok: true });
  }

  if (route.startsWith("/auth/invitations/") && method === "GET") {
    const token = path[2];
    if (token === "expired") {
      return jsonError(410, "NOT_FOUND", "This invitation has expired. Contact your workspace administrator.");
    }
    if (token === "revoked") {
      return jsonError(410, "ACCESS_DENIED", "This invitation has been revoked by the organization administrator.");
    }
    const found = store.invitations.find((i) => i.token === token) ?? store.invitations[0];
    const org = store.organizations.find((o) => o.id === found.organizationId) ?? store.organizations[0];
    return NextResponse.json({
      invitation: found,
      organizationName: org.name,
      organizationSlug: org.slug,
    });
  }

  if (route === "/auth/accept-invite" && method === "POST") {
    const body = await parseJson<{ token?: string; name?: string; password?: string }>(req);
    const found = store.invitations.find((i) => i.token === body?.token);
    if (found) found.status = "accepted";
    const fallbackUser = store.users.find((u) => u.id === "user_alex") ?? store.users[0];
    const res = NextResponse.json({ ok: true, redirectSlug: "northstar-learning" });
    return withSessionCookie(res, fallbackUser.id);
  }

  if (route === "/onboarding" && method === "POST") {
    const body = await parseJson<{
      name: string;
      legalName?: string;
      industry: string;
      orgType: "business" | "education" | "other";
      country: string;
      timezone: string;
      currency: string;
      planId: string;
      modules: ModuleKey[];
      invites?: string[];
    }>(req);

    if (!body?.name) return jsonError(400, "VALIDATION_ERROR", "Organization name is required.");

    const slug = body.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "") || `org-${Date.now()}`;
    const orgId = `org_${Date.now()}`;
    const currentUser = resolveSessionUser(req, store) ?? store.users.find((u) => u.id === "user_alex")!;

    const newOrg: OrganizationSummary = {
      id: orgId,
      slug,
      name: body.name,
      legalName: body.legalName || body.name,
      industry: body.industry || "Services",
      orgType: body.orgType || "business",
      country: body.country || "United States",
      timezone: body.timezone || "America/New_York",
      locale: "en-US",
      currency: body.currency || "USD",
      dateFormat: "MMM d, yyyy",
      status: "active",
      logoText: body.name.slice(0, 2).toUpperCase(),
      createdAt: new Date().toISOString().slice(0, 10),
      lastActivityAt: new Date().toISOString(),
      ownerName: currentUser.name,
      ownerEmail: currentUser.email,
      seatCount: 1,
      seatLimit: 50,
      storageUsedGb: 0.4,
      storageLimitGb: 100,
    };

    store.organizations.unshift(newOrg);
    const selectedModules: ModuleKey[] = body.modules?.length ? body.modules : ["hr", "staff_tasks"];
    store.subscriptions[orgId] = {
      id: `sub_${Date.now()}`,
      organizationId: orgId,
      planId: body.planId || "plan_professional",
      planName: body.planId === "plan_enterprise" ? "Enterprise" : body.planId === "plan_starter" ? "Starter" : "Professional",
      status: "trialing",
      billingInterval: "monthly",
      currency: newOrg.currency,
      monthlyTotal: selectedModules.reduce((sum, key) => sum + (MODULE_CATALOG.find((m) => m.key === key)?.monthlyPriceUsd ?? 39), 0),
      currentPeriodStart: new Date().toISOString().slice(0, 10),
      currentPeriodEnd: "2027-01-12",
      modules: selectedModules.map((m) => ({ module: m, status: "trialing", trialEndsAt: "2026-12-26" })),
      limits: { seats: 50, storageGb: 100 },
    };

    currentUser.memberships.push({
      organizationId: orgId,
      slug,
      name: newOrg.name,
      industry: newOrg.industry,
      status: "active",
      roles: ["Organization Owner"],
    });
    store.memberships[`${currentUser.id}:${orgId}`] = {
      organizationId: orgId,
      userId: currentUser.id,
      roles: ["Organization Owner"],
      permissions: ["*"],
      lmsRole: "admin",
      tasksRole: "admin",
      receptionRole: "admin",
      hrRole: "admin",
    };

    const res = NextResponse.json({ organization: newOrg });
    return withSessionCookie(res, currentUser.id);
  }

  // ---------------- AUTHENTICATED CHECK ----------------
  const sessionUser = resolveSessionUser(req, store);
  if (!sessionUser) {
    return jsonError(401, "UNAUTHENTICATED", "Your session has expired or you are not signed in.");
  }

  if (route === "/me" && method === "GET") {
    return NextResponse.json({ user: sessionUser });
  }

  if (route === "/me" && method === "PATCH") {
    const body = await parseJson<{ name?: string; title?: string }>(req);
    if (body?.name) sessionUser.name = body.name;
    if (body?.title) sessionUser.title = body.title;
    return NextResponse.json({ user: sessionUser });
  }

  // ---------------- PLATFORM SUPER ADMIN ROUTES ----------------
  if (route.startsWith("/platform")) {
    if (!sessionUser.isPlatformAdmin) {
      return jsonError(403, "ACCESS_DENIED", "Platform Super Admin privileges are required to access /platform.");
    }

    if (route === "/platform/overview" && method === "GET") {
      const activeSubs = Object.values(store.subscriptions);
      const mrr = activeSubs.reduce((acc, s) => acc + (s.status === "active" ? s.monthlyTotal : 0), 0);
      return NextResponse.json({
        kpis: {
          totalOrganizations: store.organizations.length,
          activeSubscriptions: activeSubs.filter((s) => s.status === "active").length,
          trialingSubscriptions: activeSubs.filter((s) => s.status === "trialing").length,
          suspendedOrganizations: store.organizations.filter((o) => o.status === "suspended").length,
          mrr,
          arr: mrr * 12,
          activeUsers: store.members.filter((m) => m.status === "active").length + 114,
          failedPayments: store.invoices.filter((i) => i.status === "failed").length,
        },
        moduleAdoption: MODULE_CATALOG.map((m) => ({
          module: m.shortName,
          count: Object.values(store.subscriptions).filter((s) => s.modules.some((ent) => ent.module === m.key)).length,
        })),
        recentSignups: store.organizations.slice(0, 4),
        failedInvoices: store.invoices.filter((i) => i.status === "failed"),
      });
    }

    if (route === "/platform/organizations" && method === "GET") {
      if (sim === "empty") return NextResponse.json({ items: [] });
      const items = store.organizations.map((org) => ({
        ...org,
        subscriptionStatus: store.subscriptions[org.id]?.status ?? "active",
        activeModules: store.subscriptions[org.id]?.modules.map((m) => m.module) ?? [],
      }));
      return NextResponse.json({ items });
    }

    if (route.startsWith("/platform/organizations/") && path.length === 3 && method === "GET") {
      const org = resolveOrg(store, path[2]);
      if (!org) return jsonError(404, "NOT_FOUND", "Organization not found.");
      return NextResponse.json({
        organization: org,
        subscription: store.subscriptions[org.id],
        invoices: store.invoices.filter((i) => i.organizationId === org.id),
        members: store.members.filter((m) => m.organizationId === org.id),
        auditEvents: store.auditEvents.filter((a) => a.organizationId === org.id),
      });
    }

    if (route.startsWith("/platform/organizations/") && path[3] === "status" && method === "PATCH") {
      const org = resolveOrg(store, path[2]);
      if (!org) return jsonError(404, "NOT_FOUND", "Organization not found.");
      const body = await parseJson<{ status: "active" | "suspended"; reason?: string }>(req);
      if (!body?.status) return jsonError(400, "VALIDATION_ERROR", "Status is required.");
      org.status = body.status;
      appendAuditEvent(store, {
        organizationId: org.id,
        organizationName: org.name,
        actorId: sessionUser.id,
        actorName: sessionUser.name,
        actorRole: "Platform Super Admin",
        action: `platform.organization.${body.status}`,
        target: `${org.name} (${org.id})`,
        outcome: "success",
        metadata: body.reason ? { reason: body.reason } : undefined,
      });
      return NextResponse.json({ organization: org });
    }

    if (route === "/platform/subscriptions" && method === "GET") {
      const items = Object.values(store.subscriptions).map((sub) => ({
        ...sub,
        organizationName: store.organizations.find((o) => o.id === sub.organizationId)?.name ?? sub.organizationId,
      }));
      return NextResponse.json({ items });
    }

    if (route === "/platform/plans" && method === "GET") {
      return NextResponse.json({ items: store.plans });
    }

    if (route === "/platform/plans" && method === "PATCH") {
      const body = await parseJson<Partial<(typeof store.plans)[number]> & { id: string }>(req);
      const plan = store.plans.find((p) => p.id === body?.id);
      if (!plan) return jsonError(404, "NOT_FOUND", "Plan not found.");
      Object.assign(plan, body);
      appendAuditEvent(store, {
        actorId: sessionUser.id,
        actorName: sessionUser.name,
        actorRole: "Platform Super Admin",
        action: "platform.plan.updated",
        target: plan.name,
        outcome: "success",
      });
      return NextResponse.json({ plan });
    }

    if (route === "/platform/users" && method === "GET") {
      return NextResponse.json({ items: store.users });
    }

    if (route === "/platform/audit-logs" && method === "GET") {
      return NextResponse.json({ items: store.auditEvents });
    }
  }

  // ---------------- TENANT ROUTES: /organizations/:orgKey/... ----------------
  if (path[0] === "organizations" && path.length >= 2) {
    const org = resolveOrg(store, path[1]);
    if (!org) {
      return jsonError(404, "TENANT_NOT_FOUND", "Organization workspace does not exist or could not be found.");
    }

    const membership = resolveMembership(store, sessionUser, org.id);
    if (!membership && !sessionUser.isPlatformAdmin) {
      return jsonError(403, "ACCESS_DENIED", "You are not a member of this organization.");
    }
    const effectiveMembership: CurrentMembership = membership ?? {
      organizationId: org.id,
      userId: sessionUser.id,
      roles: ["Support Observer"],
      permissions: ["workspace.people.read", "workspace.audit.read"],
    };

    const sub = store.subscriptions[org.id];
    const subRoute = `/${path.slice(2).join("/")}`;

    // Context endpoint
    if (subRoute === "/context" && method === "GET") {
      return NextResponse.json({
        organization: org,
        membership: effectiveMembership,
        entitlements: sub?.modules ?? [],
        subscription: sub,
        isDemo: true,
      });
    }

    // Overview endpoint
    if (subRoute === "/overview" && method === "GET") {
      const pendingInvites = store.invitations.filter((i) => i.organizationId === org.id && i.status === "pending").length;
      const pendingLeaves = store.leaveRequests.filter((l) => l.organizationId === org.id && l.status === "pending").length;
      const pendingExpenses = store.financeExpenses.filter((e) => e.organizationId === org.id && e.status === "pending_approval").length;
      const pendingTasks = store.staffTasks.filter((t) => t.organizationId === org.id && t.status === "in_review").length;
      return NextResponse.json({
        pendingInvites,
        pendingApprovals: pendingLeaves + pendingExpenses + pendingTasks,
        recentActivity: store.auditEvents.filter((a) => a.organizationId === org.id).slice(0, 6),
        stats: {
          employees: store.employees.filter((e) => e.organizationId === org.id).length,
          openLeads: store.crmLeads.filter((l) => l.organizationId === org.id && l.stage !== "won" && l.stage !== "lost").length,
          publishedCourses: store.courses.filter((c) => c.organizationId === org.id && c.status === "published").length,
          onSiteVisitors: store.visitors.filter((v) => v.organizationId === org.id && v.status === "checked_in").length,
          openTasks: store.staffTasks.filter((t) => t.organizationId === org.id && t.status !== "completed" && t.status !== "cancelled").length,
        },
      });
    }

    // Settings update
    if (subRoute === "/settings" && method === "PATCH") {
      if (!hasPermission(effectiveMembership, "workspace.settings.manage")) {
        return jsonError(403, "ACCESS_DENIED", "You do not have permission to update organization settings.");
      }
      const body = await parseJson<Partial<OrganizationSummary>>(req);
      if (body) {
        Object.assign(org, body);
        appendAuditEvent(store, {
          organizationId: org.id,
          organizationName: org.name,
          actorId: sessionUser.id,
          actorName: sessionUser.name,
          actorRole: effectiveMembership.roles[0] ?? "Member",
          action: "workspace.settings.updated",
          target: org.name,
          outcome: "success",
        });
      }
      return NextResponse.json({ organization: org });
    }

    // People
    if (subRoute === "/people" && method === "GET") {
      if (sim === "empty") return NextResponse.json({ items: [] });
      return NextResponse.json({ items: store.members.filter((m) => m.organizationId === org.id) });
    }

    if (subRoute.startsWith("/people/") && method === "PATCH") {
      if (!hasPermission(effectiveMembership, "workspace.people.manage")) {
        return jsonError(403, "ACCESS_DENIED", "Permission required to modify member access.");
      }
      const memberId = path[3];
      const member = store.members.find((m) => m.id === memberId && m.organizationId === org.id);
      if (!member) return jsonError(404, "NOT_FOUND", "Member not found.");
      const body = await parseJson<{ roles?: string[]; status?: "active" | "deactivated"; department?: string }>(req);
      if (body?.roles) member.roles = body.roles;
      if (body?.status) member.status = body.status;
      if (body?.department) member.department = body.department;
      appendAuditEvent(store, {
        organizationId: org.id,
        organizationName: org.name,
        actorId: sessionUser.id,
        actorName: sessionUser.name,
        actorRole: effectiveMembership.roles[0] ?? "Admin",
        action: "workspace.member.updated",
        target: `${member.name} (${member.email})`,
        outcome: "success",
      });
      return NextResponse.json({ member });
    }

    // Roles
    if (subRoute === "/roles" && method === "GET") {
      return NextResponse.json({ items: store.roles.filter((r) => r.organizationId === org.id) });
    }

    if (subRoute === "/roles" && method === "POST") {
      if (!hasPermission(effectiveMembership, "workspace.roles.manage")) {
        return jsonError(403, "ACCESS_DENIED", "Permission required to create roles.");
      }
      const body = await parseJson<{ name: string; description: string; permissions: string[] }>(req);
      if (!body?.name) return jsonError(400, "VALIDATION_ERROR", "Role name is required.");
      const role = {
        id: `role_${Date.now()}`,
        organizationId: org.id,
        name: body.name,
        description: body.description || "Custom organization role",
        isSystem: false,
        permissions: body.permissions || [],
        memberCount: 0,
      };
      store.roles.push(role);
      return NextResponse.json({ role }, { status: 201 });
    }

    if (subRoute.startsWith("/roles/") && method === "PATCH") {
      if (!hasPermission(effectiveMembership, "workspace.roles.manage")) {
        return jsonError(403, "ACCESS_DENIED", "Permission required to update roles.");
      }
      const roleId = path[3];
      const role = store.roles.find((r) => r.id === roleId && r.organizationId === org.id);
      if (!role) return jsonError(404, "NOT_FOUND", "Role not found.");
      const body = await parseJson<{ name?: string; description?: string; permissions?: string[] }>(req);
      if (body?.name) role.name = body.name;
      if (body?.description) role.description = body.description;
      if (body?.permissions) role.permissions = body.permissions;
      return NextResponse.json({ role });
    }

    // Invitations
    if (subRoute === "/invitations" && method === "GET") {
      if (sim === "empty") return NextResponse.json({ items: [] });
      return NextResponse.json({ items: store.invitations.filter((i) => i.organizationId === org.id) });
    }

    if (subRoute === "/invitations" && method === "POST") {
      if (!hasPermission(effectiveMembership, "workspace.people.manage")) {
        return jsonError(403, "ACCESS_DENIED", "Permission required to invite members.");
      }
      const body = await parseJson<{ email: string; roles: string[]; department?: string }>(req);
      if (!body?.email) return jsonError(400, "VALIDATION_ERROR", "Email is required.");
      const inv = {
        id: `inv_${Date.now()}`,
        organizationId: org.id,
        email: body.email,
        invitedByName: sessionUser.name,
        roles: body.roles?.length ? body.roles : ["Employee"],
        department: body.department,
        status: "pending" as const,
        sentAt: new Date().toISOString(),
        expiresAt: "2026-12-26T23:59:59Z",
        token: `tok_${Date.now()}`,
      };
      store.invitations.unshift(inv);
      return NextResponse.json({ invitation: inv }, { status: 201 });
    }

    if (subRoute.startsWith("/invitations/") && method === "PATCH") {
      const inv = store.invitations.find((i) => i.id === path[3] && i.organizationId === org.id);
      if (!inv) return jsonError(404, "NOT_FOUND", "Invitation not found.");
      const body = await parseJson<{ status: "pending" | "revoked" }>(req);
      if (body?.status) inv.status = body.status;
      return NextResponse.json({ invitation: inv });
    }

    // Subscription & Billing
    if (subRoute === "/subscription" && method === "GET") {
      return NextResponse.json({ subscription: sub });
    }

    if (subRoute === "/subscription/preview" && method === "POST") {
      if (!hasPermission(effectiveMembership, "workspace.subscription.manage")) {
        return jsonError(403, "ACCESS_DENIED", "Billing permission required.");
      }
      const body = await parseJson<{ planId: string; modules: ModuleKey[]; billingInterval: "monthly" | "annual" }>(req);
      const modules = body?.modules ?? [];
      const rawMonthly = modules.reduce(
        (sum, key) => sum + (MODULE_CATALOG.find((m) => m.key === key)?.monthlyPriceUsd ?? 39),
        0
      );
      const discount = body?.billingInterval === "annual" ? 0.85 : 1;
      const nextInvoiceTotal = Math.round(rawMonthly * discount);
      const proratedChargeNow = Math.max(0, Math.round((nextInvoiceTotal - sub.monthlyTotal) * 0.55));
      return NextResponse.json({
        preview: {
          currentPlanName: sub.planName,
          proposedPlanName:
            body?.planId === "plan_enterprise" ? "Enterprise" : body?.planId === "plan_starter" ? "Starter" : "Professional",
          currentModules: sub.modules.map((m) => m.module),
          proposedModules: modules,
          billingInterval: body?.billingInterval ?? sub.billingInterval,
          currency: sub.currency,
          proratedChargeNow,
          nextInvoiceTotal,
          effectiveDate: new Date().toISOString().slice(0, 10),
          limitChanges: [
            body?.planId === "plan_enterprise" ? "Seat limit increases to 250 seats" : "Seat limit: 60 seats",
            "Server-verified module entitlements updated immediately upon confirmation",
          ],
        },
      });
    }

    if (subRoute === "/subscription" && method === "PATCH") {
      if (!hasPermission(effectiveMembership, "workspace.subscription.manage")) {
        return jsonError(403, "ACCESS_DENIED", "Billing permission required.");
      }
      const body = await parseJson<{ planId: string; modules: ModuleKey[]; billingInterval: "monthly" | "annual" }>(req);
      const modules = body?.modules ?? [];
      const rawMonthly = modules.reduce(
        (sum, key) => sum + (MODULE_CATALOG.find((m) => m.key === key)?.monthlyPriceUsd ?? 39),
        0
      );
      const discount = body?.billingInterval === "annual" ? 0.85 : 1;
      sub.planId = body?.planId ?? sub.planId;
      sub.planName =
        body?.planId === "plan_enterprise" ? "Enterprise" : body?.planId === "plan_starter" ? "Starter" : "Professional";
      sub.billingInterval = body?.billingInterval ?? sub.billingInterval;
      sub.monthlyTotal = Math.round(rawMonthly * discount);
      sub.modules = modules.map((m) => ({ module: m, status: "active" }));
      appendAuditEvent(store, {
        organizationId: org.id,
        organizationName: org.name,
        actorId: sessionUser.id,
        actorName: sessionUser.name,
        actorRole: effectiveMembership.roles[0] ?? "Owner",
        action: "subscription.updated",
        target: `${sub.planName} (${modules.join(", ")})`,
        outcome: "success",
      });
      return NextResponse.json({ subscription: sub });
    }

    if (subRoute === "/billing" && method === "GET") {
      return NextResponse.json({ items: store.invoices.filter((i) => i.organizationId === org.id) });
    }

    // Notifications
    if (subRoute === "/notifications" && method === "GET") {
      return NextResponse.json({ items: store.notifications.filter((n) => n.organizationId === org.id) });
    }

    if (subRoute === "/notifications/read-all" && method === "POST") {
      store.notifications
        .filter((n) => n.organizationId === org.id)
        .forEach((n) => {
          n.read = true;
        });
      return NextResponse.json({ ok: true });
    }

    if (subRoute.startsWith("/notifications/") && method === "PATCH") {
      const n = store.notifications.find((item) => item.id === path[3] && item.organizationId === org.id);
      if (!n) return jsonError(404, "NOT_FOUND", "Notification not found.");
      n.read = true;
      return NextResponse.json({ notification: n });
    }

    // Audit Logs
    if (subRoute === "/audit-logs" && method === "GET") {
      return NextResponse.json({ items: store.auditEvents.filter((a) => a.organizationId === org.id) });
    }

    // ---------------- MODULE 1: HR ----------------
    if (subRoute.startsWith("/hr")) {
      const denied = enforceModuleAndPermission(store, org, effectiveMembership, "hr", "hr.employee.read");
      if (denied) return denied;

      if (subRoute === "/hr/summary" && method === "GET") {
        const emps = store.employees.filter((e) => e.organizationId === org.id);
        const att = store.attendance.filter((a) => a.organizationId === org.id);
        const leaves = store.leaveRequests.filter((l) => l.organizationId === org.id);
        return NextResponse.json({
          headcount: emps.length,
          activeCount: emps.filter((e) => e.status === "active").length,
          onLeaveCount: emps.filter((e) => e.status === "on_leave").length,
          pendingLeaves: leaves.filter((l) => l.status === "pending").length,
          attendancePresent: att.filter((a) => a.status === "present" || a.status === "remote").length,
          departments: store.departments.filter((d) => d.organizationId === org.id),
          recentEmployees: emps.slice(0, 5),
        });
      }

      if (subRoute === "/hr/employees" && method === "GET") {
        if (sim === "empty") return NextResponse.json({ items: [] });
        return NextResponse.json({ items: store.employees.filter((e) => e.organizationId === org.id) });
      }

      if (subRoute === "/hr/employees" && method === "POST") {
        if (!hasPermission(effectiveMembership, "hr.employee.create")) {
          return jsonError(403, "ACCESS_DENIED", "Permission required to create employee records.");
        }
        const body = await parseJson<{
          name: string;
          email: string;
          department: string;
          designation: string;
          location?: string;
          employmentType?: "full_time" | "part_time" | "contract";
        }>(req);
        if (!body?.name || !body?.email) return jsonError(400, "VALIDATION_ERROR", "Name and email are required.");
        const emp = {
          id: `emp_${Date.now()}`,
          organizationId: org.id,
          employeeCode: `${org.logoText || "EM"}-${1010 + store.employees.length}`,
          name: body.name,
          email: body.email,
          phone: "+1 555-0190",
          department: body.department || "Operations",
          departmentId: "dept_gen",
          designation: body.designation || "Specialist",
          employmentType: body.employmentType || "full_time",
          location: body.location || org.country,
          status: "active" as const,
          joinedAt: new Date().toISOString().slice(0, 10),
          managerName: sessionUser.name,
        };
        store.employees.unshift(emp);
        return NextResponse.json({ employee: emp }, { status: 201 });
      }

      if (subRoute.startsWith("/hr/employees/") && method === "GET") {
        const emp = store.employees.find((e) => e.id === path[4] && e.organizationId === org.id);
        if (!emp) return jsonError(404, "NOT_FOUND", "Employee record not found.");
        return NextResponse.json({
          employee: emp,
          attendance: store.attendance.filter((a) => a.employeeId === emp.id),
          leaves: store.leaveRequests.filter((l) => l.employeeId === emp.id),
          documents: store.hrDocuments.filter((d) => d.employeeId === emp.id),
          assets: store.assets.filter((a) => a.assigneeName === emp.name && a.organizationId === org.id),
          payslips: store.payslips.filter((p) => p.employeeId === emp.id),
        });
      }

      if (subRoute === "/hr/departments" && method === "GET") {
        return NextResponse.json({ items: store.departments.filter((d) => d.organizationId === org.id) });
      }
      if (subRoute === "/hr/designations" && method === "GET") {
        return NextResponse.json({ items: store.designations.filter((d) => d.organizationId === org.id) });
      }
      if (subRoute === "/hr/attendance" && method === "GET") {
        return NextResponse.json({ items: store.attendance.filter((a) => a.organizationId === org.id) });
      }
      if (subRoute === "/hr/attendance" && method === "POST") {
        const body = await parseJson<{ id: string; clockIn: string; clockOut: string; note: string }>(req);
        const rec = store.attendance.find((a) => a.id === body?.id && a.organizationId === org.id);
        if (rec && body) {
          rec.clockIn = body.clockIn;
          rec.clockOut = body.clockOut;
          rec.status = "present";
          rec.exceptionNote = `Corrected: ${body.note}`;
        }
        return NextResponse.json({ item: rec });
      }
      if (subRoute === "/hr/leaves" && method === "GET") {
        return NextResponse.json({
          balances: store.leaveBalances,
          items: store.leaveRequests.filter((l) => l.organizationId === org.id),
        });
      }
      if (subRoute === "/hr/leaves" && method === "POST") {
        const body = await parseJson<{
          leaveType: "Annual Leave" | "Sick Leave" | "Personal Leave" | "Parental Leave";
          startDate: string;
          endDate: string;
          reason: string;
        }>(req);
        if (!body?.startDate || !body?.endDate || !body?.reason) {
          return jsonError(400, "VALIDATION_ERROR", "Dates and reason are required.");
        }
        const leave = {
          id: `lv_${Date.now()}`,
          organizationId: org.id,
          employeeId: "emp_demo_001",
          employeeName: sessionUser.name,
          department: "Operations",
          leaveType: body.leaveType,
          startDate: body.startDate,
          endDate: body.endDate,
          days: 2,
          reason: body.reason,
          status: "pending" as const,
          submittedAt: new Date().toISOString(),
        };
        store.leaveRequests.unshift(leave);
        return NextResponse.json({ leave }, { status: 201 });
      }
      if (subRoute.startsWith("/hr/leaves/") && method === "PATCH") {
        if (!hasPermission(effectiveMembership, "hr.leave.approve")) {
          return jsonError(403, "ACCESS_DENIED", "Leave approval permission required.");
        }
        const lv = store.leaveRequests.find((l) => l.id === path[4] && l.organizationId === org.id);
        if (!lv) return jsonError(404, "NOT_FOUND", "Leave request not found.");
        const body = await parseJson<{ status: "approved" | "rejected"; decisionNote?: string }>(req);
        if (body?.status) lv.status = body.status;
        if (body?.decisionNote) lv.decisionNote = body.decisionNote;
        return NextResponse.json({ leave: lv });
      }
      if (subRoute === "/hr/shifts" && method === "GET") {
        return NextResponse.json({ items: store.shifts.filter((s) => s.organizationId === org.id) });
      }
      if (subRoute === "/hr/performance" && method === "GET") {
        return NextResponse.json({ items: store.performance.filter((p) => p.organizationId === org.id) });
      }
      if (subRoute === "/hr/documents" && method === "GET") {
        return NextResponse.json({ items: store.hrDocuments.filter((d) => d.organizationId === org.id) });
      }
    }

    // ---------------- MODULE 2: PAYROLL ----------------
    if (subRoute.startsWith("/payroll")) {
      const denied = enforceModuleAndPermission(store, org, effectiveMembership, "payroll", "payroll.payslip.self");
      if (denied) {
        const adminDenied = enforceModuleAndPermission(store, org, effectiveMembership, "payroll", "payroll.read");
        if (adminDenied) return adminDenied;
      }

      if (subRoute === "/payroll/runs" && method === "GET") {
        return NextResponse.json({ items: store.payrollRuns.filter((r) => r.organizationId === org.id) });
      }
      if (subRoute.startsWith("/payroll/runs/") && method === "GET") {
        const run = store.payrollRuns.find((r) => r.id === path[4] && r.organizationId === org.id);
        if (!run) return jsonError(404, "NOT_FOUND", "Payroll run not found.");
        return NextResponse.json({ run });
      }
      if (subRoute.startsWith("/payroll/runs/") && method === "PATCH") {
        const run = store.payrollRuns.find((r) => r.id === path[4] && r.organizationId === org.id);
        if (!run) return jsonError(404, "NOT_FOUND", "Payroll run not found.");
        const body = await parseJson<{ status: "review" | "approved" | "processing" | "paid" }>(req);
        if (body?.status === "approved" && !hasPermission(effectiveMembership, "payroll.run.approve")) {
          return jsonError(403, "ACCESS_DENIED", "Payroll approval permission required.");
        }
        if (body?.status) {
          run.status = body.status;
          if (body.status === "approved" || body.status === "paid") {
            run.approvedBy = sessionUser.name;
          }
        }
        return NextResponse.json({ run });
      }
      if (subRoute === "/payroll/salary-structures" && method === "GET") {
        return NextResponse.json({ items: store.salaryStructures.filter((s) => s.organizationId === org.id) });
      }
      if (subRoute === "/payroll/payslips" && method === "GET") {
        return NextResponse.json({ items: store.payslips.filter((p) => p.organizationId === org.id) });
      }
      if (subRoute === "/payroll/deductions" && method === "GET") {
        return NextResponse.json({ items: store.deductions.filter((d) => d.organizationId === org.id) });
      }
    }

    // ---------------- MODULE 3: CRM ----------------
    if (subRoute.startsWith("/crm")) {
      const denied = enforceModuleAndPermission(store, org, effectiveMembership, "crm", "crm.lead.read");
      if (denied) return denied;

      if (subRoute === "/crm/leads" && method === "GET") {
        if (sim === "empty") return NextResponse.json({ items: [] });
        return NextResponse.json({ items: store.crmLeads.filter((l) => l.organizationId === org.id) });
      }
      if (subRoute === "/crm/leads" && method === "POST") {
        if (!hasPermission(effectiveMembership, "crm.lead.create")) {
          return jsonError(403, "ACCESS_DENIED", "Permission required to create CRM leads.");
        }
        const body = await parseJson<{ name: string; company: string; email: string; phone?: string; estimatedValue?: number }>(req);
        if (!body?.name || !body?.company) return jsonError(400, "VALIDATION_ERROR", "Lead name and company are required.");
        const lead = {
          id: `lead_${Date.now()}`,
          organizationId: org.id,
          name: body.name,
          company: body.company,
          email: body.email || "contact@example.com",
          phone: body.phone || "+44 20 7946 0000",
          source: "Inbound Web" as const,
          ownerName: sessionUser.name,
          stage: "new" as const,
          priority: "medium" as const,
          estimatedValue: Number(body.estimatedValue ?? 15000),
          currency: org.currency,
          lastActivityAt: new Date().toISOString(),
          nextFollowUpAt: "2026-12-20",
          notes: [],
          stageHistory: [{ stage: "new" as const, changedBy: sessionUser.name, changedAt: new Date().toISOString() }],
        };
        store.crmLeads.unshift(lead);
        return NextResponse.json({ lead }, { status: 201 });
      }
      if (subRoute.startsWith("/crm/leads/") && method === "GET") {
        const lead = store.crmLeads.find((l) => l.id === path[4] && l.organizationId === org.id);
        if (!lead) return jsonError(404, "NOT_FOUND", "Lead not found.");
        return NextResponse.json({ lead });
      }
      if (subRoute.startsWith("/crm/leads/") && method === "PATCH") {
        if (!hasPermission(effectiveMembership, "crm.lead.assign")) {
          return jsonError(403, "ACCESS_DENIED", "Permission required to update pipeline stage.");
        }
        const lead = store.crmLeads.find((l) => l.id === path[4] && l.organizationId === org.id);
        if (!lead) return jsonError(404, "NOT_FOUND", "Lead not found.");
        const body = await parseJson<{ stage?: typeof lead.stage; note?: string; ownerName?: string }>(req);
        if (body?.stage && body.stage !== lead.stage) {
          lead.stage = body.stage;
          lead.stageHistory.push({ stage: body.stage, changedBy: sessionUser.name, changedAt: new Date().toISOString() });
        }
        if (body?.ownerName) lead.ownerName = body.ownerName;
        if (body?.note) {
          lead.notes.unshift({
            id: `note_${Date.now()}`,
            authorName: sessionUser.name,
            body: body.note,
            createdAt: new Date().toISOString(),
          });
        }
        lead.lastActivityAt = new Date().toISOString();
        return NextResponse.json({ lead });
      }
      if (subRoute === "/crm/contacts" && method === "GET") {
        return NextResponse.json({ items: store.crmContacts.filter((c) => c.organizationId === org.id) });
      }
      if (subRoute === "/crm/companies" && method === "GET") {
        return NextResponse.json({ items: store.crmCompanies.filter((c) => c.organizationId === org.id) });
      }
      if (subRoute === "/crm/activities" && method === "GET") {
        return NextResponse.json({ items: store.crmActivities.filter((a) => a.organizationId === org.id) });
      }
    }

    // ---------------- MODULE 4: LMS ----------------
    if (subRoute.startsWith("/lms")) {
      const denied = enforceModuleAndPermission(store, org, effectiveMembership, "lms", "lms.course.read");
      if (denied) return denied;

      if (subRoute === "/lms/courses" && method === "GET") {
        if (sim === "empty") return NextResponse.json({ items: [] });
        return NextResponse.json({ items: store.courses.filter((c) => c.organizationId === org.id) });
      }
      if (subRoute === "/lms/courses" && method === "POST") {
        if (!hasPermission(effectiveMembership, "lms.course.manage")) {
          return jsonError(403, "ACCESS_DENIED", "Course creation permission required.");
        }
        const body = await parseJson<{ title: string; category: string; description: string }>(req);
        if (!body?.title) return jsonError(400, "VALIDATION_ERROR", "Course title is required.");
        const course = {
          id: `course_${Date.now()}`,
          organizationId: org.id,
          title: body.title,
          category: body.category || "Operations",
          trainerId: sessionUser.id,
          trainerName: sessionUser.name,
          status: "draft" as const,
          enrolledStudents: 0,
          completionRate: 0,
          durationHours: 6,
          description: body.description || "Structured cohort training module.",
          learningOutcomes: ["Apply core operational best practices"],
          lessons: [],
        };
        store.courses.unshift(course);
        return NextResponse.json({ course }, { status: 201 });
      }
      if (subRoute.startsWith("/lms/courses/") && method === "GET") {
        const course = store.courses.find((c) => c.id === path[4] && c.organizationId === org.id);
        if (!course) return jsonError(404, "NOT_FOUND", "Course not found.");
        return NextResponse.json({ course });
      }
      if (subRoute.startsWith("/lms/lessons/") && method === "GET") {
        const lessonId = path[4];
        for (const course of store.courses.filter((c) => c.organizationId === org.id)) {
          const lesson = course.lessons.find((l) => l.id === lessonId);
          if (lesson) return NextResponse.json({ course, lesson });
        }
        return jsonError(404, "NOT_FOUND", "Lesson not found.");
      }
      if (subRoute === "/lms/batches" && method === "GET") {
        return NextResponse.json({ items: store.batches.filter((b) => b.organizationId === org.id) });
      }
      if (subRoute === "/lms/assessments" && method === "GET") {
        return NextResponse.json({ items: store.assessments.filter((a) => a.organizationId === org.id) });
      }
      if (subRoute.startsWith("/lms/assessments/") && method === "POST") {
        const asmt = store.assessments.find((a) => a.id === path[4] && a.organizationId === org.id);
        if (!asmt) return jsonError(404, "NOT_FOUND", "Assessment not found.");
        asmt.status = "graded";
        asmt.scorePercent = 88;
        asmt.feedback = "Recorded attempt verified and scored.";
        return NextResponse.json({ assessment: asmt });
      }
      if (subRoute === "/lms/certificates" && method === "GET") {
        return NextResponse.json({ items: store.certificates.filter((c) => c.organizationId === org.id) });
      }
      if (subRoute === "/lms/announcements" && method === "GET") {
        return NextResponse.json({ items: store.announcements.filter((a) => a.organizationId === org.id) });
      }
    }

    // ---------------- MODULE 5: RECRUITMENT ----------------
    if (subRoute.startsWith("/recruitment")) {
      const denied = enforceModuleAndPermission(store, org, effectiveMembership, "recruitment", "recruitment.job.read");
      if (denied) return denied;

      if (subRoute === "/recruitment/jobs" && method === "GET") {
        return NextResponse.json({ items: store.jobs.filter((j) => j.organizationId === org.id) });
      }
      if (subRoute === "/recruitment/jobs" && method === "POST") {
        if (!hasPermission(effectiveMembership, "recruitment.job.manage")) {
          return jsonError(403, "ACCESS_DENIED", "Permission required to create job openings.");
        }
        const body = await parseJson<{ title: string; department: string; location: string }>(req);
        if (!body?.title) return jsonError(400, "VALIDATION_ERROR", "Job title is required.");
        const job = {
          id: `job_${Date.now()}`,
          organizationId: org.id,
          title: body.title,
          department: body.department || "Operations",
          location: body.location || "London",
          employmentType: "Full-time" as const,
          hiringManager: sessionUser.name,
          status: "published" as const,
          applicantCount: 0,
          openings: 1,
          publishedAt: new Date().toISOString().slice(0, 10),
        };
        store.jobs.unshift(job);
        return NextResponse.json({ job }, { status: 201 });
      }
      if (subRoute.startsWith("/recruitment/jobs/") && method === "GET") {
        const job = store.jobs.find((j) => j.id === path[4] && j.organizationId === org.id);
        if (!job) return jsonError(404, "NOT_FOUND", "Job requisition not found.");
        return NextResponse.json({ job, candidates: store.candidates.filter((c) => c.jobId === job.id) });
      }
      if (subRoute === "/recruitment/candidates" && method === "GET") {
        return NextResponse.json({ items: store.candidates.filter((c) => c.organizationId === org.id) });
      }
      if (subRoute.startsWith("/recruitment/candidates/") && method === "GET") {
        const candidate = store.candidates.find((c) => c.id === path[4] && c.organizationId === org.id);
        if (!candidate) return jsonError(404, "NOT_FOUND", "Candidate not found.");
        return NextResponse.json({ candidate });
      }
      if (subRoute === "/recruitment/interviews" && method === "GET") {
        return NextResponse.json({ items: store.interviews.filter((i) => i.organizationId === org.id) });
      }
    }

    // ---------------- MODULE 6: EQUIPMENT ----------------
    if (subRoute.startsWith("/equipment")) {
      const denied = enforceModuleAndPermission(store, org, effectiveMembership, "equipment", "equipment.asset.read");
      if (denied) return denied;

      if (subRoute === "/equipment/assets" && method === "GET") {
        return NextResponse.json({ items: store.assets.filter((a) => a.organizationId === org.id) });
      }
      if (subRoute === "/equipment/assets" && method === "POST") {
        if (!hasPermission(effectiveMembership, "equipment.asset.manage")) {
          return jsonError(403, "ACCESS_DENIED", "Permission required to register assets.");
        }
        const body = await parseJson<{ assetTag: string; name: string; category: "Laptop" | "Monitor" | "Audio/Video" | "Mobile Device" | "Network"; location: string }>(req);
        if (!body?.assetTag || !body?.name) return jsonError(400, "VALIDATION_ERROR", "Asset tag and name are required.");
        const asset = {
          id: `ast_${Date.now()}`,
          organizationId: org.id,
          assetTag: body.assetTag,
          name: body.name,
          category: body.category || "Laptop",
          serialNumber: `SN-${Math.random().toString(36).slice(2, 10).toUpperCase()}`,
          location: body.location || "Main Vault",
          purchaseDate: new Date().toISOString().slice(0, 10),
          purchaseValue: 1850,
          currency: org.currency,
          warrantyEndDate: "2029-12-12",
          status: "available" as const,
        };
        store.assets.unshift(asset);
        return NextResponse.json({ asset }, { status: 201 });
      }
      if (subRoute.startsWith("/equipment/assets/") && method === "GET") {
        const asset = store.assets.find((a) => a.id === path[4] && a.organizationId === org.id);
        if (!asset) return jsonError(404, "NOT_FOUND", "Asset not found.");
        return NextResponse.json({ asset, maintenance: store.maintenance.filter((m) => m.assetId === asset.id) });
      }
      if (subRoute.startsWith("/equipment/assets/") && method === "PATCH") {
        if (!hasPermission(effectiveMembership, "equipment.asset.manage")) {
          return jsonError(403, "ACCESS_DENIED", "Asset management permission required.");
        }
        const asset = store.assets.find((a) => a.id === path[4] && a.organizationId === org.id);
        if (!asset) return jsonError(404, "NOT_FOUND", "Asset not found.");
        const body = await parseJson<{ status?: typeof asset.status; assigneeName?: string; handoverConfirmed?: boolean }>(req);
        if (body?.status) asset.status = body.status;
        if (body?.assigneeName !== undefined) asset.assigneeName = body.assigneeName || undefined;
        if (body?.handoverConfirmed !== undefined) asset.handoverConfirmed = body.handoverConfirmed;
        return NextResponse.json({ asset });
      }
      if (subRoute === "/equipment/maintenance" && method === "GET") {
        return NextResponse.json({ items: store.maintenance.filter((m) => m.organizationId === org.id) });
      }
    }

    // ---------------- MODULE 7: RECEPTION ----------------
    if (subRoute.startsWith("/reception")) {
      const denied = enforceModuleAndPermission(store, org, effectiveMembership, "reception", "reception.visitor.read");
      if (denied) return denied;

      if (subRoute === "/reception/visitors" && method === "GET") {
        if (sim === "empty") return NextResponse.json({ items: [] });
        return NextResponse.json({ items: store.visitors.filter((v) => v.organizationId === org.id) });
      }
      if (subRoute === "/reception/visitors/check-in" && method === "POST") {
        if (!hasPermission(effectiveMembership, "reception.visitor.check_in")) {
          return jsonError(403, "ACCESS_DENIED", "Check-in permission required.");
        }
        const body = await parseJson<{
          visitorName: string;
          company: string;
          email?: string;
          phone?: string;
          hostName: string;
          purpose: string;
          location: string;
          policyAcknowledged: boolean;
        }>(req);
        if (!body?.visitorName || !body?.hostName || !body?.policyAcknowledged) {
          return jsonError(400, "VALIDATION_ERROR", "Visitor name, host, and policy acknowledgment are required.");
        }
        const visitor = {
          id: `vis_${Date.now()}`,
          organizationId: org.id,
          visitorName: body.visitorName,
          company: body.company || "Independent",
          email: body.email || "visitor@example.com",
          phone: body.phone || "+44 7700 900000",
          hostName: body.hostName,
          hostDepartment: "Operations",
          purpose: body.purpose || "Scheduled meeting",
          location: body.location || "Main Lobby",
          badgeCode: `V-${210 + store.visitors.length}`,
          policyAcknowledged: true,
          status: "checked_in" as const,
          checkedInAt: new Date().toISOString(),
        };
        store.visitors.unshift(visitor);
        appendAuditEvent(store, {
          organizationId: org.id,
          organizationName: org.name,
          actorId: sessionUser.id,
          actorName: sessionUser.name,
          actorRole: effectiveMembership.roles[0] ?? "Receptionist",
          action: "reception.visitor.checked_in",
          target: `${visitor.visitorName} (${visitor.badgeCode})`,
          outcome: "success",
        });
        return NextResponse.json({ visitor }, { status: 201 });
      }
      if (subRoute.startsWith("/reception/visitors/") && subRoute.endsWith("/check-out") && method === "POST") {
        if (!hasPermission(effectiveMembership, "reception.visitor.check_out")) {
          return jsonError(403, "ACCESS_DENIED", "Check-out permission required.");
        }
        const visitor = store.visitors.find((v) => v.id === path[4] && v.organizationId === org.id);
        if (!visitor) return jsonError(404, "NOT_FOUND", "Visitor not found.");
        visitor.status = "checked_out";
        visitor.checkedOutAt = new Date().toISOString();
        return NextResponse.json({ visitor });
      }
      if (subRoute.startsWith("/reception/visitors/") && path.length === 5 && method === "GET") {
        const visitor = store.visitors.find((v) => v.id === path[4] && v.organizationId === org.id);
        if (!visitor) return jsonError(404, "NOT_FOUND", "Visitor record not found.");
        return NextResponse.json({ visitor });
      }
      if (subRoute.startsWith("/reception/visitors/") && path.length === 5 && method === "PATCH") {
        const visitor = store.visitors.find((v) => v.id === path[4] && v.organizationId === org.id);
        if (!visitor) return jsonError(404, "NOT_FOUND", "Visitor record not found.");
        const body = await parseJson<{ status?: typeof visitor.status }>(req);
        if (body?.status) visitor.status = body.status;
        if (body?.status === "checked_in") visitor.checkedInAt = new Date().toISOString();
        return NextResponse.json({ visitor });
      }
      if (subRoute === "/reception/appointments" && method === "GET") {
        return NextResponse.json({ items: store.appointments.filter((a) => a.organizationId === org.id) });
      }
      if (subRoute === "/reception/appointments" && method === "POST") {
        if (!hasPermission(effectiveMembership, "reception.appointment.manage")) {
          return jsonError(403, "ACCESS_DENIED", "Appointment management permission required.");
        }
        const body = await parseJson<{ visitorName: string; company: string; hostName: string; location: string; purpose: string; scheduledAt: string }>(req);
        if (!body?.visitorName || !body?.scheduledAt) return jsonError(400, "VALIDATION_ERROR", "Visitor and scheduled time required.");
        const appt = {
          id: `appt_${Date.now()}`,
          organizationId: org.id,
          visitorName: body.visitorName,
          company: body.company || "Independent",
          hostName: body.hostName || sessionUser.name,
          location: body.location || "London HQ · Lobby",
          purpose: body.purpose || "Meeting",
          scheduledAt: body.scheduledAt,
          timezone: org.timezone,
          status: "confirmed" as const,
        };
        store.appointments.unshift(appt);
        return NextResponse.json({ appointment: appt }, { status: 201 });
      }
    }

    // ---------------- MODULE 8: STAFF TASKS ----------------
    if (subRoute.startsWith("/staff-tasks")) {
      const denied = enforceModuleAndPermission(store, org, effectiveMembership, "staff_tasks", "staff_tasks.task.read");
      if (denied) return denied;

      if (subRoute === "/staff-tasks/tasks" && method === "GET") {
        if (sim === "empty") return NextResponse.json({ items: [] });
        return NextResponse.json({ items: store.staffTasks.filter((t) => t.organizationId === org.id) });
      }
      if (subRoute === "/staff-tasks/tasks" && method === "POST") {
        if (!hasPermission(effectiveMembership, "staff_tasks.task.create")) {
          return jsonError(403, "ACCESS_DENIED", "Permission required to create tasks.");
        }
        const body = await parseJson<{
          title: string;
          description?: string;
          assigneeName: string;
          department?: string;
          priority?: "low" | "medium" | "high" | "urgent";
          dueAt: string;
          requiresReview?: boolean;
        }>(req);
        if (!body?.title || !body?.dueAt) return jsonError(400, "VALIDATION_ERROR", "Title and due date are required.");
        const task = {
          id: `task_${Date.now()}`,
          organizationId: org.id,
          title: body.title,
          description: body.description || "",
          assigneeName: body.assigneeName || "Riley Chen",
          assigneeId: "user_riley",
          createdByName: sessionUser.name,
          department: body.department || "Client Delivery",
          category: "Operations",
          priority: body.priority || "medium",
          status: "todo" as const,
          startAt: new Date().toISOString().slice(0, 10),
          dueAt: body.dueAt,
          progress: 0,
          requiresReview: Boolean(body.requiresReview),
          checklist: [],
          comments: [],
          activities: [
            { id: `tact_${Date.now()}`, actorName: sessionUser.name, summary: "Task created", timestamp: new Date().toISOString() },
          ],
        };
        store.staffTasks.unshift(task);
        return NextResponse.json({ task }, { status: 201 });
      }
      if (subRoute.startsWith("/staff-tasks/tasks/") && method === "GET") {
        const task = store.staffTasks.find((t) => t.id === path[4] && t.organizationId === org.id);
        if (!task) return jsonError(404, "NOT_FOUND", "Task not found.");
        return NextResponse.json({ task });
      }
      if (subRoute.startsWith("/staff-tasks/tasks/") && method === "PATCH") {
        const task = store.staffTasks.find((t) => t.id === path[4] && t.organizationId === org.id);
        if (!task) return jsonError(404, "NOT_FOUND", "Task not found.");
        const body = await parseJson<{
          status?: typeof task.status;
          progress?: number;
          toggleChecklistId?: string;
          comment?: string;
          reviewNote?: string;
          assigneeName?: string;
        }>(req);

        if (body?.status === "completed" && task.requiresReview && !hasPermission(effectiveMembership, "staff_tasks.task.approve")) {
          return jsonError(403, "ACCESS_DENIED", "Only a manager with approval permission can mark reviewed tasks completed.");
        }

        if (body?.status && body.status !== task.status) {
          task.status = body.status;
          if (body.status === "completed") task.progress = 100;
          task.activities.unshift({
            id: `tact_${Date.now()}`,
            actorName: sessionUser.name,
            summary: `Changed status to ${body.status.replace("_", " ")}`,
            timestamp: new Date().toISOString(),
          });
        }
        if (body?.progress !== undefined) task.progress = body.progress;
        if (body?.reviewNote) task.reviewNote = body.reviewNote;
        if (body?.assigneeName) task.assigneeName = body.assigneeName;
        if (body?.toggleChecklistId) {
          const item = task.checklist.find((c) => c.id === body.toggleChecklistId);
          if (item) item.done = !item.done;
          const doneCount = task.checklist.filter((c) => c.done).length;
          if (task.checklist.length > 0) {
            task.progress = Math.round((doneCount / task.checklist.length) * 100);
          }
        }
        if (body?.comment) {
          task.comments.push({
            id: `tcom_${Date.now()}`,
            authorName: sessionUser.name,
            authorRole: effectiveMembership.roles[0] ?? "Member",
            body: body.comment,
            createdAt: new Date().toISOString(),
          });
        }
        return NextResponse.json({ task });
      }
    }

    // ---------------- MODULE 9: FINANCE ----------------
    if (subRoute.startsWith("/finance")) {
      const denied = enforceModuleAndPermission(store, org, effectiveMembership, "finance", "finance.read");
      if (denied) return denied;

      if (subRoute === "/finance/overview" && method === "GET") {
        const invoices = store.financeInvoices.filter((i) => i.organizationId === org.id);
        const expenses = store.financeExpenses.filter((e) => e.organizationId === org.id);
        const budgets = store.financeBudgets.filter((b) => b.organizationId === org.id);
        const accounts = store.financeAccounts.filter((a) => a.organizationId === org.id);
        return NextResponse.json({
          accounts,
          invoices,
          expenses,
          budgets,
          transactions: store.financeTransactions.filter((t) => t.organizationId === org.id),
        });
      }
      if (subRoute === "/finance/accounts" && method === "GET") {
        return NextResponse.json({ items: store.financeAccounts.filter((a) => a.organizationId === org.id) });
      }
      if (subRoute === "/finance/invoices" && method === "GET") {
        return NextResponse.json({ items: store.financeInvoices.filter((i) => i.organizationId === org.id) });
      }
      if (subRoute.startsWith("/finance/invoices/") && method === "GET") {
        const inv = store.financeInvoices.find((i) => i.id === path[4] && i.organizationId === org.id);
        if (!inv) return jsonError(404, "NOT_FOUND", "Invoice not found.");
        return NextResponse.json({ invoice: inv });
      }
      if (subRoute === "/finance/expenses" && method === "GET") {
        return NextResponse.json({ items: store.financeExpenses.filter((e) => e.organizationId === org.id) });
      }
      if (subRoute === "/finance/expenses" && method === "POST") {
        const body = await parseJson<{ title: string; category: string; costCenter: string; amount: number; receiptFileName?: string }>(req);
        if (!body?.title || !body?.amount) return jsonError(400, "VALIDATION_ERROR", "Title and amount are required.");
        const expense = {
          id: `exp_${Date.now()}`,
          organizationId: org.id,
          title: body.title,
          submittedBy: sessionUser.name,
          category: body.category || "Operations",
          costCenter: body.costCenter || "General",
          amount: Number(body.amount),
          currency: org.currency,
          incurredAt: new Date().toISOString().slice(0, 10),
          receiptFileName: body.receiptFileName || "receipt-uploaded.pdf",
          status: "pending_approval" as const,
        };
        store.financeExpenses.unshift(expense);
        return NextResponse.json({ expense }, { status: 201 });
      }
      if (subRoute.startsWith("/finance/expenses/") && method === "PATCH") {
        if (!hasPermission(effectiveMembership, "finance.expense.approve")) {
          return jsonError(403, "ACCESS_DENIED", "Expense approval permission required.");
        }
        const exp = store.financeExpenses.find((e) => e.id === path[4] && e.organizationId === org.id);
        if (!exp) return jsonError(404, "NOT_FOUND", "Expense not found.");
        const body = await parseJson<{ status: "approved" | "rejected" | "reimbursed" }>(req);
        if (body?.status) exp.status = body.status;
        return NextResponse.json({ expense: exp });
      }
      if (subRoute === "/finance/vendors" && method === "GET") {
        return NextResponse.json({ items: store.financeVendors.filter((v) => v.organizationId === org.id) });
      }
      if (subRoute === "/finance/budgets" && method === "GET") {
        return NextResponse.json({ items: store.financeBudgets.filter((b) => b.organizationId === org.id) });
      }
      if (subRoute === "/finance/transactions" && method === "GET") {
        return NextResponse.json({ items: store.financeTransactions.filter((t) => t.organizationId === org.id) });
      }
    }
  }

  return jsonError(404, "NOT_FOUND", `Endpoint ${method} ${route} was not found.`);
}

export const GET = handleRequest;
export const POST = handleRequest;
export const PATCH = handleRequest;
export const DELETE = handleRequest;
