import type { QueryClient } from "@tanstack/react-query";

export const queryKeys = {
  me: ["me"] as const,
  platform: {
    overview: ["platform", "overview"] as const,
    organizations: (filters?: Record<string, unknown>) => ["platform", "organizations", filters ?? {}] as const,
    organizationDetail: (orgId: string) => ["platform", "organizations", orgId] as const,
    subscriptions: ["platform", "subscriptions"] as const,
    plans: ["platform", "plans"] as const,
    modules: ["platform", "modules"] as const,
    users: ["platform", "users"] as const,
    auditLogs: (filters?: Record<string, unknown>) => ["platform", "audit-logs", filters ?? {}] as const,
  },
  org: {
    all: (orgId: string) => ["org", orgId] as const,
    context: (slug: string) => ["org-slug", slug, "context"] as const,
    overview: (orgId: string) => ["org", orgId, "overview"] as const,
    people: (orgId: string) => ["org", orgId, "people"] as const,
    roles: (orgId: string) => ["org", orgId, "roles"] as const,
    invitations: (orgId: string) => ["org", orgId, "invitations"] as const,
    subscription: (orgId: string) => ["org", orgId, "subscription"] as const,
    billing: (orgId: string) => ["org", orgId, "billing"] as const,
    notifications: (orgId: string) => ["org", orgId, "notifications"] as const,
    auditLogs: (orgId: string) => ["org", orgId, "audit-logs"] as const,
    moduleData: (orgId: string, module: string, resource: string, filters?: Record<string, unknown>) =>
      ["org", orgId, module, resource, filters ?? {}] as const,
  },
};

export function clearTenantCaches(queryClient: QueryClient): void {
  queryClient.removeQueries({ queryKey: ["org"] });
  queryClient.removeQueries({ queryKey: ["org-slug"] });
}
