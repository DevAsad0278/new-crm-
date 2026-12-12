"use client";

import * as React from "react";
import Link from "next/link";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import {
  ArrowRight,
  Bell,
  CheckCircle2,
  CreditCard,
  KeyRound,
  MailPlus,
  Package,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { apiClient, ApiClientError } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { getAccessibleModules, getEntitlement, isEntitlementUsable, MODULE_CATALOG } from "@/lib/entitlements";
import { hasPermission, PERMISSION_CATALOG } from "@/lib/permissions";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/formatting";
import { useUiStore } from "@/lib/store/ui-store";
import { tenantPath } from "@/lib/utils";
import { useWorkspace } from "@/components/shell/workspace-context";
import {
  AuditTimeline,
  DataTable,
  DetailPanel,
  PageHeader,
  StatCard,
  StatusBadge,
} from "@/components/data-display";
import { ConfirmDialog, EmptyState, ErrorState, LoadingSkeleton } from "@/components/feedback";
import { PermissionGuard } from "@/components/access";
import { DrawerForm, FileUploader } from "@/components/forms";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, ProgressBar } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectNative } from "@/components/ui/input";
import { Checkbox, Switch, Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import type {
  AuditEvent,
  BillingInvoice,
  InvitationRecord,
  ModuleKey,
  NotificationItem,
  OrgMemberRecord,
  RoleDefinition,
  SubscriptionChangePreview,
  SubscriptionChangeRequest,
  SubscriptionDetail,
} from "@/types/core";

export function WorkspaceOverviewView() {
  const { organization, membership, entitlements, subscription } = useWorkspace();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.overview(organization.id),
    queryFn: () =>
      apiClient.get<{
        pendingInvites: number;
        pendingApprovals: number;
        recentActivity: AuditEvent[];
        stats: {
          employees: number;
          openLeads: number;
          publishedCourses: number;
          onSiteVisitors: number;
          openTasks: number;
        };
      }>(`/api/v1/organizations/${organization.id}/overview`),
  });

  if (isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const accessibleModules = getAccessibleModules(entitlements, membership);
  const seatPct = Math.round((organization.seatCount / organization.seatLimit) * 100);
  const storagePct = Math.round((organization.storageUsedGb / organization.storageLimitGb) * 100);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`${organization.name} Workspace`}
        description={`Tenant context: ${organization.industry} · ${organization.timezone} · Currency ${organization.currency}`}
        badge={<StatusBadge status={subscription.status} label={`${subscription.planName} Plan`} />}
        actions={
          hasPermission(membership, "workspace.subscription.manage") ? (
            <Button asChild size="sm">
              <Link href={tenantPath(organization.slug, "/subscription")}>Manage Modules & Plan</Link>
            </Button>
          ) : null
        }
      />

      {/* Common KPI row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Modules"
          value={accessibleModules.length}
          hint={`Out of ${entitlements.length} subscribed entitlements`}
          icon={Package}
        />
        <StatCard
          label="Workspace Seats"
          value={`${organization.seatCount} / ${organization.seatLimit}`}
          hint={`${seatPct}% seat utilization`}
          icon={Users}
        />
        <StatCard
          label="Pending Invitations"
          value={data.pendingInvites}
          hint="Awaiting teammate acceptance"
          icon={MailPlus}
        />
        <StatCard
          label="Pending Approvals"
          value={data.pendingApprovals}
          hint="Leave, expenses & task reviews"
          trend={data.pendingApprovals > 0 ? "Needs review" : "All clear"}
          trendTone={data.pendingApprovals > 0 ? "warning" : "success"}
          icon={CheckCircle2}
        />
      </div>

      {/* Role + Entitlement Adaptive Module Widgets */}
      <div className="grid gap-4 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-4">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Your Permitted Modules</CardTitle>
                <CardDescription>
                  Generated from {organization.name}&apos;s active entitlements and your {membership.roles.join(", ")} role.
                </CardDescription>
              </div>
              <Button asChild variant="outline" size="sm">
                <Link href={tenantPath(organization.slug, "/modules")}>View all</Link>
              </Button>
            </CardHeader>
            <CardContent className="grid gap-3 sm:grid-cols-2">
              {accessibleModules.map((mod) => {
                const ent = getEntitlement(entitlements, mod.key);
                return (
                  <Link
                    key={mod.key}
                    href={tenantPath(organization.slug, mod.basePath)}
                    className="group flex flex-col justify-between rounded-[var(--radius-md)] border border-border bg-surface-subtle p-4 transition-colors hover:border-primary hover:bg-surface"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground group-hover:text-primary">
                        {mod.name}
                      </span>
                      {ent && <StatusBadge status={ent.status} />}
                    </div>
                    <p className="mt-1.5 line-clamp-2 text-xs text-muted-foreground">{mod.description}</p>
                    <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary">
                      Open {mod.shortName}
                      <ArrowRight className="h-3 w-3" />
                    </span>
                  </Link>
                );
              })}
            </CardContent>
          </Card>

          {/* Module-specific snapshots gated by BOTH entitlement and permission */}
          <div className="grid gap-4 sm:grid-cols-2">
            {isEntitlementUsable(getEntitlement(entitlements, "lms")?.status) &&
              hasPermission(membership, "lms.course.read") && (
                <Card>
                  <CardHeader>
                    <CardTitle>LMS Snapshot</CardTitle>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between text-xs">
                    <div>
                      <p className="text-2xl font-semibold tabular-nums">{data.stats.publishedCourses}</p>
                      <p className="text-muted-foreground">Published courses</p>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <Link href={tenantPath(organization.slug, "/lms")}>Open LMS</Link>
                    </Button>
                  </CardContent>
                </Card>
              )}

            {isEntitlementUsable(getEntitlement(entitlements, "crm")?.status) &&
              hasPermission(membership, "crm.lead.read") && (
                <Card>
                  <CardHeader>
                    <CardTitle>CRM Pipeline Snapshot</CardTitle>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between text-xs">
                    <div>
                      <p className="text-2xl font-semibold tabular-nums">{data.stats.openLeads}</p>
                      <p className="text-muted-foreground">Open pipeline leads</p>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <Link href={tenantPath(organization.slug, "/crm/pipeline")}>Open Pipeline</Link>
                    </Button>
                  </CardContent>
                </Card>
              )}

            {isEntitlementUsable(getEntitlement(entitlements, "reception")?.status) &&
              hasPermission(membership, "reception.visitor.read") && (
                <Card>
                  <CardHeader>
                    <CardTitle>Front-Desk On Site</CardTitle>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between text-xs">
                    <div>
                      <p className="text-2xl font-semibold tabular-nums">{data.stats.onSiteVisitors}</p>
                      <p className="text-muted-foreground">Checked-in visitors</p>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <Link href={tenantPath(organization.slug, "/reception")}>Open Reception</Link>
                    </Button>
                  </CardContent>
                </Card>
              )}

            {isEntitlementUsable(getEntitlement(entitlements, "staff_tasks")?.status) &&
              hasPermission(membership, "staff_tasks.task.read") && (
                <Card>
                  <CardHeader>
                    <CardTitle>Staff Tasks Open</CardTitle>
                  </CardHeader>
                  <CardContent className="flex items-center justify-between text-xs">
                    <div>
                      <p className="text-2xl font-semibold tabular-nums">{data.stats.openTasks}</p>
                      <p className="text-muted-foreground">Active tasks across team</p>
                    </div>
                    <Button asChild variant="outline" size="sm">
                      <Link href={tenantPath(organization.slug, "/staff-tasks/board")}>Open Board</Link>
                    </Button>
                  </CardContent>
                </Card>
              )}
          </div>
        </div>

        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Workspace Setup & Capacity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Seat Allocation</span>
                  <span className="font-medium tabular-nums">{organization.seatCount} / {organization.seatLimit}</span>
                </div>
                <ProgressBar value={seatPct} />
              </div>
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Document Storage</span>
                  <span className="font-medium tabular-nums">{organization.storageUsedGb} / {organization.storageLimitGb} GB</span>
                </div>
                <ProgressBar value={storagePct} />
              </div>
              {organization.studentLimit && (
                <div className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">LMS Student Cap</span>
                    <span className="font-medium tabular-nums">{organization.studentCount ?? 0} / {organization.studentLimit}</span>
                  </div>
                  <ProgressBar value={Math.round(((organization.studentCount ?? 0) / organization.studentLimit) * 100)} />
                </div>
              )}
              <div className="border-t border-border pt-3 space-y-1.5">
                <p className="font-medium text-foreground">Profile Completion (92%)</p>
                <p className="text-muted-foreground">
                  Renewal: {formatDate(subscription.currentPeriodEnd)} · {formatCurrency(subscription.monthlyTotal, subscription.currency)}/mo
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Recent Workspace Activity</CardTitle>
            </CardHeader>
            <CardContent>
              <AuditTimeline
                events={data.recentActivity.map((a) => ({
                  id: a.id,
                  actor: a.actorName,
                  summary: `${a.action} (${a.target})`,
                  timestamp: formatDateTime(a.timestamp, organization.timezone, organization.locale),
                }))}
              />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

export function SubscribedModulesView() {
  const { organization, entitlements, membership } = useWorkspace();
  const canManageBilling = hasPermission(membership, "workspace.subscription.manage");

  const visibleModules = canManageBilling
    ? MODULE_CATALOG
    : MODULE_CATALOG.filter((m) => Boolean(getEntitlement(entitlements, m.key)));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Subscribed Modules"
        description={
          canManageBilling
            ? "Inspect active module entitlements or configure your subscription catalogue."
            : "Modules currently entitled to your organization workspace."
        }
        actions={
          canManageBilling ? (
            <Button asChild size="sm">
              <Link href={tenantPath(organization.slug, "/subscription")}>Change Subscription</Link>
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {visibleModules.map((mod) => {
          const ent = getEntitlement(entitlements, mod.key);
          const usable = ent ? isEntitlementUsable(ent.status) : false;
          return (
            <Card key={mod.key} className="flex flex-col justify-between">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <Badge variant="neutral">{mod.category}</Badge>
                  {ent ? (
                    <StatusBadge status={ent.status} />
                  ) : (
                    <Badge variant="neutral">Not Subscribed</Badge>
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{mod.name}</h3>
                  <p className="mt-1 text-xs text-muted-foreground">{mod.description}</p>
                </div>
                <div className="flex items-center justify-between border-t border-border pt-3 text-xs">
                  <span className="font-medium tabular-nums">
                    {formatCurrency(mod.monthlyPriceUsd, organization.currency)} / mo
                  </span>
                  {usable ? (
                    <Button asChild variant="outline" size="sm">
                      <Link href={tenantPath(organization.slug, mod.basePath)}>Open Module</Link>
                    </Button>
                  ) : canManageBilling ? (
                    <Button asChild size="sm">
                      <Link href={tenantPath(organization.slug, "/subscription")}>Enable Module</Link>
                    </Button>
                  ) : (
                    <span className="text-muted-foreground">Unavailable</span>
                  )}
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export function PeopleDirectoryView() {
  const { organization, membership, refetchContext } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canManage = hasPermission(membership, "workspace.people.manage");
  const [editingMember, setEditingMember] = React.useState<OrgMemberRecord | null>(null);
  const [selectedRole, setSelectedRole] = React.useState("");
  const [confirmDeactivate, setConfirmDeactivate] = React.useState<OrgMemberRecord | null>(null);

  const peopleQuery = useQuery({
    queryKey: queryKeys.org.people(organization.id),
    queryFn: () => apiClient.get<{ items: OrgMemberRecord[] }>(`/api/v1/organizations/${organization.id}/people`),
  });

  const rolesQuery = useQuery({
    queryKey: queryKeys.org.roles(organization.id),
    queryFn: () => apiClient.get<{ items: RoleDefinition[] }>(`/api/v1/organizations/${organization.id}/roles`),
  });

  const updateMemberMutation = useMutation({
    mutationFn: (payload: { memberId: string; roles?: string[]; status?: "active" | "deactivated" }) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/people/${payload.memberId}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.people(organization.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.roles(organization.id) });
      refetchContext();
      addToast({ title: "Member membership updated", variant: "success" });
      setEditingMember(null);
      setConfirmDeactivate(null);
    },
    onError: (err) => {
      addToast({
        title: "Unable to update member",
        description: err instanceof ApiClientError ? err.message : "Error updating membership.",
        variant: "danger",
      });
    },
  });

  if (peopleQuery.isLoading) return <LoadingSkeleton variant="table" />;
  if (peopleQuery.error || !peopleQuery.data) return <ErrorState onRetry={() => peopleQuery.refetch()} />;

  const columns: ColumnDef<OrgMemberRecord, unknown>[] = [
    {
      accessorKey: "name",
      header: "Member",
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-foreground">{row.original.name}</p>
          <p className="text-[11px] text-muted-foreground">{row.original.email}</p>
        </div>
      ),
    },
    { accessorKey: "department", header: "Department" },
    {
      id: "roles",
      header: "Assigned Roles",
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.roles.map((r) => (
            <Badge key={r} variant="primary">{r}</Badge>
          ))}
        </div>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) =>
        canManage ? (
          <div className="flex items-center gap-1.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setEditingMember(row.original);
                setSelectedRole(row.original.roles[0] ?? "");
              }}
            >
              Edit Role
            </Button>
            {row.original.status === "active" && (
              <Button variant="ghost" size="sm" onClick={() => setConfirmDeactivate(row.original)}>
                Deactivate
              </Button>
            )}
          </div>
        ) : null,
    },
  ];

  return (
    <PermissionGuard permission="workspace.people.read" mode="page">
      <div className="space-y-6">
        <PageHeader
          title="People Directory"
          description="Organization-scoped user memberships and role assignments."
          actions={
            canManage ? (
              <Button asChild size="sm">
                <Link href={tenantPath(organization.slug, "/invitations")}>Invite Teammate</Link>
              </Button>
            ) : null
          }
        />

        <DataTable
          data={peopleQuery.data.items}
          columns={columns}
          searchPlaceholder="Search members by name, email, or department..."
          mobileCard={(m) => (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold">{m.name}</p>
                <StatusBadge status={m.status} />
              </div>
              <p className="text-xs text-muted-foreground">{m.email} · {m.department}</p>
              <div className="flex flex-wrap gap-1">
                {m.roles.map((r) => <Badge key={r} variant="primary">{r}</Badge>)}
              </div>
            </div>
          )}
        />

        <DrawerForm
          open={Boolean(editingMember)}
          onOpenChange={(o) => !o && setEditingMember(null)}
          title={`Update role for ${editingMember?.name ?? ""}`}
          description="Role assignments apply strictly to this organization workspace."
          footer={
            <>
              <Button variant="outline" onClick={() => setEditingMember(null)}>Cancel</Button>
              <Button
                loading={updateMemberMutation.isPending}
                onClick={() =>
                  editingMember &&
                  updateMemberMutation.mutate({ memberId: editingMember.id, roles: [selectedRole] })
                }
              >
                Save Role Assignment
              </Button>
            </>
          }
        >
          <div className="space-y-3">
            <Label htmlFor="roleSelect">Organization Role</Label>
            <SelectNative id="roleSelect" value={selectedRole} onChange={(e) => setSelectedRole(e.target.value)}>
              {(rolesQuery.data?.items?.length ? rolesQuery.data.items : [{ id: "emp", name: "Employee" }, { id: "mgr", name: "Department Manager" }]).map((r) => (
                <option key={r.id} value={r.name}>{r.name}</option>
              ))}
            </SelectNative>
          </div>
        </DrawerForm>

        <ConfirmDialog
          open={Boolean(confirmDeactivate)}
          onOpenChange={(o) => !o && setConfirmDeactivate(null)}
          title={`Deactivate ${confirmDeactivate?.name}'s membership?`}
          description="This revokes workspace access in this organization without deleting their global user identity."
          confirmLabel="Deactivate Membership"
          destructive
          loading={updateMemberMutation.isPending}
          onConfirm={() => {
            if (confirmDeactivate) {
              updateMemberMutation.mutate({ memberId: confirmDeactivate.id, status: "deactivated" });
            }
          }}
        />
      </div>
    </PermissionGuard>
  );
}

export function RolesAndPermissionsView() {
  const { organization } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [selectedRoleId, setSelectedRoleId] = React.useState<string | null>(null);
  const [createOpen, setCreateOpen] = React.useState(false);
  const [newRoleName, setNewRoleName] = React.useState("");
  const [newRoleDesc, setNewRoleDesc] = React.useState("");

  const rolesQuery = useQuery({
    queryKey: queryKeys.org.roles(organization.id),
    queryFn: () => apiClient.get<{ items: RoleDefinition[] }>(`/api/v1/organizations/${organization.id}/roles`),
  });

  const updateRoleMutation = useMutation({
    mutationFn: (payload: { id: string; permissions: string[] }) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/roles/${payload.id}`, {
        permissions: payload.permissions,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.roles(organization.id) });
      addToast({ title: "Role permissions saved", variant: "success" });
    },
    onError: (err) => {
      addToast({
        title: "Failed to save role permissions",
        description: err instanceof ApiClientError ? err.message : "Error updating role.",
        variant: "danger",
      });
    },
  });

  const createRoleMutation = useMutation({
    mutationFn: () =>
      apiClient.post<{ role: RoleDefinition }>(`/api/v1/organizations/${organization.id}/roles`, {
        name: newRoleName,
        description: newRoleDesc,
        permissions: ["workspace.people.read"],
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.roles(organization.id) });
      setCreateOpen(false);
      setNewRoleName("");
      setNewRoleDesc("");
      setSelectedRoleId(res.role.id);
      addToast({ title: `Role "${res.role.name}" created`, variant: "success" });
    },
    onError: (err) => {
      addToast({
        title: "Failed to create role",
        description: err instanceof ApiClientError ? err.message : "Error creating role.",
        variant: "danger",
      });
    },
  });

  if (rolesQuery.isLoading) return <LoadingSkeleton variant="detail" />;
  if (rolesQuery.error || !rolesQuery.data) return <ErrorState onRetry={() => rolesQuery.refetch()} />;

  const roles = rolesQuery.data.items;
  const activeRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];

  const togglePermission = (permKey: string) => {
    if (!activeRole || activeRole.isSystem) return;
    const exists = activeRole.permissions.includes(permKey);
    const next = exists
      ? activeRole.permissions.filter((p) => p !== permKey)
      : [...activeRole.permissions, permKey];
    updateRoleMutation.mutate({ id: activeRole.id, permissions: next });
  };

  const toggleGroupAll = (groupPerms: string[]) => {
    if (!activeRole || activeRole.isSystem) return;
    const allSelected = groupPerms.every((p) => activeRole.permissions.includes(p));
    const next = allSelected
      ? activeRole.permissions.filter((p) => !groupPerms.includes(p))
      : Array.from(new Set([...activeRole.permissions, ...groupPerms]));
    updateRoleMutation.mutate({ id: activeRole.id, permissions: next });
  };

  return (
    <PermissionGuard permission="workspace.roles.manage" mode="page">
      <div className="space-y-6">
        <PageHeader
          title="Roles & Permissions"
          description="Organization-scoped RBAC matrix. Permissions are enforced independently by backend endpoints."
          actions={
            <Button size="sm" onClick={() => setCreateOpen(true)}>
              <KeyRound className="h-3.5 w-3.5" />
              Create Custom Role
            </Button>
          }
        />

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-4 space-y-2">
            {roles.map((role) => (
              <button
                key={role.id}
                type="button"
                onClick={() => setSelectedRoleId(role.id)}
                className={`w-full rounded-[var(--radius-md)] border p-3.5 text-left transition-colors cursor-pointer ${
                  activeRole?.id === role.id
                    ? "border-primary bg-primary-soft/40"
                    : "border-border bg-surface hover:border-border-strong"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-foreground">{role.name}</span>
                  <Badge variant={role.isSystem ? "accent" : "neutral"} className="text-[10px]">
                    {role.isSystem ? "System" : `${role.memberCount} members`}
                  </Badge>
                </div>
                <p className="mt-1 text-[11px] text-muted-foreground">{role.description}</p>
              </button>
            ))}
          </div>

          <div className="lg:col-span-8">
            {activeRole ? (
              <Card>
                <CardHeader className="border-b border-border pb-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <CardTitle>{activeRole.name}</CardTitle>
                      <CardDescription>{activeRole.description}</CardDescription>
                    </div>
                    {activeRole.isSystem && (
                      <Badge variant="accent">Wildcard (*) · Locked System Role</Badge>
                    )}
                  </div>
                </CardHeader>
                <CardContent className="space-y-5 pt-5">
                  {PERMISSION_CATALOG.map((group) => {
                    const keys = group.permissions.map((p) => p.key);
                    const allChecked =
                      activeRole.permissions.includes("*") ||
                      keys.every((k) => activeRole.permissions.includes(k));
                    return (
                      <div key={group.module} className="rounded-[var(--radius-md)] border border-border p-4">
                        <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                          <span className="text-xs font-semibold text-foreground">{group.label}</span>
                          {!activeRole.isSystem && (
                            <button
                              type="button"
                              onClick={() => toggleGroupAll(keys)}
                              className="text-[11px] font-medium text-primary hover:underline cursor-pointer"
                            >
                              {allChecked ? "Clear section" : "Select all in section"}
                            </button>
                          )}
                        </div>
                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {group.permissions.map((perm) => {
                            const checked =
                              activeRole.permissions.includes("*") ||
                              activeRole.permissions.includes(perm.key);
                            const inherited = activeRole.inheritedPermissions?.includes(perm.key);
                            return (
                              <label
                                key={perm.key}
                                className="flex items-start gap-2.5 rounded-[var(--radius-sm)] p-1.5 text-xs hover:bg-surface-subtle cursor-pointer"
                              >
                                <Checkbox
                                  checked={checked}
                                  disabled={activeRole.isSystem}
                                  onCheckedChange={() => togglePermission(perm.key)}
                                  className="mt-0.5"
                                />
                                <div>
                                  <div className="flex items-center gap-1.5">
                                    <span className="font-medium text-foreground">{perm.label}</span>
                                    {inherited && (
                                      <Badge variant="neutral" className="text-[9px] px-1.5 py-0">
                                        Inherited
                                      </Badge>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-muted-foreground">{perm.description}</p>
                                </div>
                              </label>
                            );
                          })}
                        </div>
                      </div>
                    );
                  })}
                </CardContent>
              </Card>
            ) : null}
          </div>
        </div>

        <DrawerForm
          open={createOpen}
          onOpenChange={setCreateOpen}
          title="Create organization role"
          description="Define a new role scoped exclusively to this workspace."
          footer={
            <>
              <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
              <Button disabled={!newRoleName.trim()} loading={createRoleMutation.isPending} onClick={() => createRoleMutation.mutate()}>
                Create Role
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="roleName">Role name</Label>
              <Input id="roleName" value={newRoleName} onChange={(e) => setNewRoleName(e.target.value)} placeholder="Regional Operations Lead" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="roleDesc">Description</Label>
              <Input id="roleDesc" value={newRoleDesc} onChange={(e) => setNewRoleDesc(e.target.value)} placeholder="Manages regional tasks and visitor schedules." />
            </div>
          </div>
        </DrawerForm>
      </div>
    </PermissionGuard>
  );
}

export function InvitationsView() {
  const { organization } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [role, setRole] = React.useState("Employee");
  const [department, setDepartment] = React.useState("Operations");

  const invQuery = useQuery({
    queryKey: queryKeys.org.invitations(organization.id),
    queryFn: () => apiClient.get<{ items: InvitationRecord[] }>(`/api/v1/organizations/${organization.id}/invitations`),
  });

  const rolesQuery = useQuery({
    queryKey: queryKeys.org.roles(organization.id),
    queryFn: () => apiClient.get<{ items: RoleDefinition[] }>(`/api/v1/organizations/${organization.id}/roles`),
  });

  const inviteMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/invitations`, {
        email,
        roles: [role],
        department,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.invitations(organization.id) });
      setDrawerOpen(false);
      setEmail("");
      addToast({ title: "Invitation sent", description: `Invite dispatched to ${email}.`, variant: "success" });
    },
    onError: (err) => {
      addToast({
        title: "Failed to send invitation",
        description: err instanceof ApiClientError ? err.message : "Error sending invitation.",
        variant: "danger",
      });
    },
  });

  const revokeMutation = useMutation({
    mutationFn: (id: string) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/invitations/${id}`, { status: "revoked" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.invitations(organization.id) });
      addToast({ title: "Invitation revoked", variant: "warning" });
    },
    onError: (err) => {
      addToast({
        title: "Failed to revoke invitation",
        description: err instanceof ApiClientError ? err.message : "Error revoking invitation.",
        variant: "danger",
      });
    },
  });

  const resendMutation = useMutation({
    mutationFn: (id: string) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/invitations/${id}`, { status: "pending" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.invitations(organization.id) });
      addToast({ title: "Invitation resent", description: "New invite token and 7-day expiry generated.", variant: "success" });
    },
    onError: (err) => {
      addToast({
        title: "Failed to resend invitation",
        description: err instanceof ApiClientError ? err.message : "Error resending invitation.",
        variant: "danger",
      });
    },
  });

  if (invQuery.isLoading) return <LoadingSkeleton variant="table" />;
  if (invQuery.error || !invQuery.data) return <ErrorState onRetry={() => invQuery.refetch()} />;

  const columns: ColumnDef<InvitationRecord, unknown>[] = [
    { accessorKey: "email", header: "Invited Email" },
    {
      id: "roles",
      header: "Roles",
      cell: ({ row }) => row.original.roles.join(", "),
    },
    { accessorKey: "invitedByName", header: "Invited By" },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
    {
      accessorKey: "expiresAt",
      header: "Expires",
      cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.expiresAt)}</span>,
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) =>
        row.original.status === "pending" ? (
          <div className="flex gap-1.5">
            <Button asChild variant="outline" size="sm">
              <Link href={`/auth/accept-invite/${row.original.token}`}>Preview Link</Link>
            </Button>
            <Button variant="ghost" size="sm" onClick={() => resendMutation.mutate(row.original.id)}>
              Resend
            </Button>
            <Button variant="ghost" size="sm" onClick={() => revokeMutation.mutate(row.original.id)}>
              Revoke
            </Button>
          </div>
        ) : row.original.status === "expired" || row.original.status === "revoked" ? (
          <Button variant="outline" size="sm" onClick={() => resendMutation.mutate(row.original.id)}>
            Resend
          </Button>
        ) : null,
    },
  ];

  return (
    <PermissionGuard permission="workspace.people.manage" mode="page">
      <div className="space-y-6">
        <PageHeader
          title="Invitations"
          description="Track pending, accepted, expired, and revoked teammate invitations."
          actions={
            <Button size="sm" onClick={() => setDrawerOpen(true)}>
              <MailPlus className="h-3.5 w-3.5" />
              Invite User
            </Button>
          }
        />

        <DataTable data={invQuery.data.items} columns={columns} searchPlaceholder="Search invitations..." />

        <DrawerForm
          open={drawerOpen}
          onOpenChange={setDrawerOpen}
          title="Invite teammate by email"
          description="Recipients receive a tokenized invitation link to join this workspace."
          footer={
            <>
              <Button variant="outline" onClick={() => setDrawerOpen(false)}>Cancel</Button>
              <Button disabled={!email.includes("@")} loading={inviteMutation.isPending} onClick={() => inviteMutation.mutate()}>
                Send Invitation
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="invEmail">Work email</Label>
              <Input id="invEmail" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colleague@example.com" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invRole">Assigned role</Label>
              <SelectNative id="invRole" value={role} onChange={(e) => setRole(e.target.value)}>
                {(rolesQuery.data?.items?.length
                  ? rolesQuery.data.items.filter((r) => r.name !== "Organization Owner")
                  : [{ id: "emp", name: "Employee" }]
                ).map((r) => (
                  <option key={r.id} value={r.name}>{r.name}</option>
                ))}
              </SelectNative>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="invDept">Department scope</Label>
              <Input id="invDept" value={department} onChange={(e) => setDepartment(e.target.value)} />
            </div>
          </div>
        </DrawerForm>
      </div>
    </PermissionGuard>
  );
}

export function SubscriptionManagementView() {
  const { organization, subscription, refetchContext } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();

  const [selectedPlan, setSelectedPlan] = React.useState(subscription.planId);
  const [interval, setInterval] = React.useState<"monthly" | "annual">(subscription.billingInterval);
  const [selectedModules, setSelectedModules] = React.useState<ModuleKey[]>(
    subscription.modules.map((m) => m.module)
  );
  const [preview, setPreview] = React.useState<SubscriptionChangePreview | null>(null);
  const [confirmOpen, setConfirmOpen] = React.useState(false);

  const subQuery = useQuery({
    queryKey: queryKeys.org.subscription(organization.id),
    queryFn: () =>
      apiClient.get<{ subscription: SubscriptionDetail; pendingRequest?: SubscriptionChangeRequest }>(
        `/api/v1/organizations/${organization.id}/subscription`
      ),
  });
  const pendingRequest = subQuery.data?.pendingRequest;

  const toggleModule = (key: ModuleKey) => {
    setPreview(null);
    setSelectedModules((prev) => (prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]));
  };

  const previewMutation = useMutation({
    mutationFn: () =>
      apiClient.post<{ preview: SubscriptionChangePreview }>(
        `/api/v1/organizations/${organization.id}/subscription/preview`,
        { planId: selectedPlan, modules: selectedModules, billingInterval: interval }
      ),
    onSuccess: (res) => {
      setPreview(res.preview);
    },
  });

  const applyMutation = useMutation({
    mutationFn: () =>
      apiClient.patch<{ subscription: SubscriptionDetail; request?: SubscriptionChangeRequest; message?: string }>(
        `/api/v1/organizations/${organization.id}/subscription`,
        {
          planId: selectedPlan,
          modules: selectedModules,
          billingInterval: interval,
        }
      ),
    onSuccess: (res) => {
      setConfirmOpen(false);
      setPreview(null);
      queryClient.invalidateQueries({ queryKey: queryKeys.org.all(organization.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.subscription(organization.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.notifications(organization.id) });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.context(organization.slug) });
      refetchContext();
      addToast({
        title: "Change request submitted",
        description: res.message ?? "A platform administrator will review and apply your subscription change.",
        variant: "success",
      });
    },
  });

  return (
    <PermissionGuard permission="workspace.subscription.manage" mode="page">
      <div className="space-y-6">
        <PageHeader
          title="Subscription & Module Entitlements"
          description="Select modules or change your plan. Requests are reviewed and applied manually by a platform administrator."
          badge={<StatusBadge status={subscription.status} label={`${subscription.planName} · ${subscription.billingInterval}`} />}
        />

        {pendingRequest && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-accent-border bg-accent-soft px-4 py-3 text-xs text-accent-foreground">
            <div>
              <p className="font-semibold">Pending subscription change request</p>
              <p className="text-muted-foreground">
                Requested by {pendingRequest.requestedByName} on {formatDate(pendingRequest.createdAt)} ·{" "}
                {pendingRequest.modules.length} module(s) ({pendingRequest.billingInterval}). A platform administrator will review and apply it.
              </p>
            </div>
            <StatusBadge status={pendingRequest.status} />
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-8 space-y-5">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between">
                <div>
                  <CardTitle>Plan & Billing Interval</CardTitle>
                  <CardDescription>Current monthly recurring rate: {formatCurrency(subscription.monthlyTotal, subscription.currency)}</CardDescription>
                </div>
                <div className="inline-flex rounded-[var(--radius-sm)] border border-border p-1">
                  <Button size="sm" variant={interval === "monthly" ? "primary" : "ghost"} onClick={() => { setPreview(null); setInterval("monthly"); }}>
                    Monthly
                  </Button>
                  <Button size="sm" variant={interval === "annual" ? "primary" : "ghost"} onClick={() => { setPreview(null); setInterval("annual"); }}>
                    Annual (-15%)
                  </Button>
                </div>
              </CardHeader>
              <CardContent className="grid gap-3 sm:grid-cols-3">
                {[
                  { id: "plan_starter", name: "Starter", limits: "25 seats · 50 GB" },
                  { id: "plan_professional", name: "Professional", limits: "60 seats · 150 GB" },
                  { id: "plan_enterprise", name: "Enterprise", limits: "250 seats · 500 GB" },
                ].map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => { setPreview(null); setSelectedPlan(p.id); }}
                    className={`rounded-[var(--radius-md)] border p-3.5 text-left cursor-pointer ${
                      selectedPlan === p.id ? "border-primary bg-primary-soft/40" : "border-border hover:border-border-strong"
                    }`}
                  >
                    <p className="text-xs font-semibold text-foreground">{p.name}</p>
                    <p className="mt-0.5 text-[11px] text-muted-foreground">{p.limits}</p>
                  </button>
                ))}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Select Subscribed Modules ({selectedModules.length})</CardTitle>
                <CardDescription>Toggle modules to include in your proposed entitlement set.</CardDescription>
              </CardHeader>
              <CardContent className="grid gap-2.5 sm:grid-cols-2">
                {MODULE_CATALOG.map((mod) => {
                  const checked = selectedModules.includes(mod.key);
                  return (
                    <label
                      key={mod.key}
                      className="flex cursor-pointer items-center justify-between gap-3 rounded-[var(--radius-sm)] border border-border p-3 hover:border-border-strong"
                    >
                      <div className="flex items-center gap-2.5">
                        <Checkbox checked={checked} onCheckedChange={() => toggleModule(mod.key)} />
                        <div>
                          <p className="text-xs font-semibold text-foreground">{mod.name}</p>
                          <p className="text-[11px] text-muted-foreground">{mod.category}</p>
                        </div>
                      </div>
                      <span className="text-xs font-medium tabular-nums">${mod.monthlyPriceUsd}</span>
                    </label>
                  );
                })}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-4 space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Change Impact Summary</CardTitle>
                <CardDescription>Server-calculated preview required before applying changes.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4 text-xs">
                <Button
                  className="w-full"
                  variant="outline"
                  disabled={selectedModules.length === 0}
                  loading={previewMutation.isPending}
                  onClick={() => previewMutation.mutate()}
                >
                  Calculate Server Preview
                </Button>

                {preview ? (
                  <div className="space-y-3 rounded-[var(--radius-md)] border border-primary/25 bg-primary-soft/30 p-4">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Plan</span>
                      <span className="font-semibold">{preview.currentPlanName} → {preview.proposedPlanName}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Effective Date</span>
                      <span className="font-medium tabular-nums">{preview.effectiveDate}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Prorated Charge Today</span>
                      <span className="font-semibold text-foreground tabular-nums">
                        {formatCurrency(preview.proratedChargeNow, preview.currency)}
                      </span>
                    </div>
                    <div className="flex justify-between border-t border-border pt-2">
                      <span className="text-muted-foreground">Next Invoice Rate</span>
                      <span className="text-sm font-semibold text-primary tabular-nums">
                        {formatCurrency(preview.nextInvoiceTotal, preview.currency)}/mo
                      </span>
                    </div>
                    <ul className="space-y-1 text-[11px] text-muted-foreground">
                      {preview.limitChanges.map((l) => (
                        <li key={l}>• {l}</li>
                      ))}
                    </ul>
                    <Button className="w-full" onClick={() => setConfirmOpen(true)}>
                      Review & Submit Request
                    </Button>
                  </div>
                ) : (
                  <p className="text-[11px] text-muted-foreground">
                    Modify modules or plan above and click &ldquo;Calculate Server Preview&rdquo; to inspect exact proration.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        </div>

        <ConfirmDialog
          open={confirmOpen}
          onOpenChange={setConfirmOpen}
          title="Submit subscription change request"
          description={`Submit request for ${preview?.proposedPlanName ?? ""} with ${selectedModules.length} modules? Estimated rate: ${formatCurrency(preview?.nextInvoiceTotal ?? 0, organization.currency)}/mo. Changes are applied manually by a platform administrator.`}
          confirmLabel="Submit Change Request"
          loading={applyMutation.isPending}
          onConfirm={() => applyMutation.mutate()}
        />
      </div>
    </PermissionGuard>
  );
}

export function BillingHistoryView() {
  const { organization, subscription } = useWorkspace();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.billing(organization.id),
    queryFn: () => apiClient.get<{ items: BillingInvoice[] }>(`/api/v1/organizations/${organization.id}/billing`),
  });

  const subQuery = useQuery({
    queryKey: queryKeys.org.subscription(organization.id),
    queryFn: () =>
      apiClient.get<{ subscription: SubscriptionDetail; pendingRequest?: SubscriptionChangeRequest }>(
        `/api/v1/organizations/${organization.id}/subscription`
      ),
  });
  const pendingRequest = subQuery.data?.pendingRequest;

  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const columns: ColumnDef<BillingInvoice, unknown>[] = [
    { accessorKey: "invoiceNumber", header: "Invoice #" },
    { accessorKey: "description", header: "Description" },
    {
      accessorKey: "issuedAt",
      header: "Issued",
      cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.issuedAt)}</span>,
    },
    {
      accessorKey: "amount",
      header: "Amount",
      cell: ({ row }) => (
        <span className="font-semibold tabular-nums">
          {formatCurrency(row.original.amount, row.original.currency)}
        </span>
      ),
    },
    {
      accessorKey: "status",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status} />,
    },
  ];

  return (
    <PermissionGuard permission="workspace.subscription.manage" mode="page">
      <div className="space-y-6">
        <PageHeader
          title="Billing & Invoices"
          description="Subscription invoice ledger managed by platform administrators (no automatic card billing)."
          actions={
            <Button asChild variant="outline" size="sm">
              <Link href={tenantPath(organization.slug, "/subscription")}>
                <CreditCard className="h-3.5 w-3.5" />
                Request Plan Change
              </Link>
            </Button>
          }
        />
        <Card>
          <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4 text-xs">
            <div className="space-y-1">
              <p className="font-semibold text-foreground">
                {subscription.planName} Plan · {formatCurrency(subscription.monthlyTotal, subscription.currency)}/mo ({subscription.billingInterval})
              </p>
              <p className="text-muted-foreground">
                Current period ends {formatDate(subscription.currentPeriodEnd)} · Invoices and plan changes are processed manually by platform support.
              </p>
            </div>
            <StatusBadge status={subscription.status} />
          </CardContent>
        </Card>
        {pendingRequest && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[var(--radius-md)] border border-accent-border bg-accent-soft px-4 py-3 text-xs text-accent-foreground">
            <div>
              <p className="font-semibold">Pending subscription change request</p>
              <p className="text-muted-foreground">
                Submitted {formatDate(pendingRequest.createdAt)} by {pendingRequest.requestedByName} ({pendingRequest.modules.length} modules, {pendingRequest.billingInterval}). Awaiting platform administrator review.
              </p>
            </div>
            <StatusBadge status={pendingRequest.status} />
          </div>
        )}
        <DataTable data={data.items} columns={columns} searchPlaceholder="Search invoices..." />
      </div>
    </PermissionGuard>
  );
}

export function OrganizationSettingsView() {
  const { organization, refetchContext } = useWorkspace();
  const { addToast } = useUiStore();
  const [name, setName] = React.useState(organization.name);
  const [industry, setIndustry] = React.useState(organization.industry);
  const [timezone, setTimezone] = React.useState(organization.timezone);
  const [currency, setCurrency] = React.useState(organization.currency);
  const [logoFile, setLogoFile] = React.useState<{ name: string; sizeLabel: string } | null>({
    name: `${organization.slug}-logo.svg`,
    sizeLabel: "24 KB",
  });

  const auditQuery = useQuery({
    queryKey: queryKeys.org.auditLogs(organization.id),
    queryFn: () => apiClient.get<{ items: AuditEvent[] }>(`/api/v1/organizations/${organization.id}/audit-logs`),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/settings`, {
        name,
        industry,
        timezone,
        currency,
      }),
    onSuccess: () => {
      refetchContext();
      addToast({ title: "Organization settings updated", variant: "success" });
    },
    onError: (err) => {
      addToast({
        title: "Failed to save settings",
        description: err instanceof ApiClientError ? err.message : "Error saving settings.",
        variant: "danger",
      });
    },
  });

  return (
    <PermissionGuard permission="workspace.settings.manage" mode="page">
      <div className="space-y-6">
        <PageHeader
          title="Organization Settings"
          description="Configure company profile, regional formatting, security policies, and tenant audit logs."
        />

        <Tabs defaultValue="general">
          <TabsList>
            <TabsTrigger value="general">General</TabsTrigger>
            <TabsTrigger value="localization">Localization</TabsTrigger>
            <TabsTrigger value="security">Security & Integrations</TabsTrigger>
            <TabsTrigger value="audit">Audit Log</TabsTrigger>
          </TabsList>

          <TabsContent value="general">
            <Card>
              <CardContent className="p-6 space-y-5 max-w-2xl">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="orgName">Organization Name</Label>
                    <Input id="orgName" value={name} onChange={(e) => setName(e.target.value)} />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="orgIndustry">Industry</Label>
                    <Input id="orgIndustry" value={industry} onChange={(e) => setIndustry(e.target.value)} />
                  </div>
                </div>
                <FileUploader label="Organization Logo" accept=".svg,.png,.jpg" value={logoFile} onChange={setLogoFile} />
                <Button loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
                  Save General Settings
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="localization">
            <Card>
              <CardContent className="p-6 space-y-4 max-w-2xl">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="tz">Default Timezone</Label>
                    <SelectNative id="tz" value={timezone} onChange={(e) => setTimezone(e.target.value)}>
                      <option value="America/New_York">America/New_York</option>
                      <option value="America/Los_Angeles">America/Los_Angeles</option>
                      <option value="Europe/London">Europe/London</option>
                    </SelectNative>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="curr">Default Currency</Label>
                    <SelectNative id="curr" value={currency} onChange={(e) => setCurrency(e.target.value)}>
                      <option value="USD">USD ($)</option>
                      <option value="GBP">GBP (£)</option>
                      <option value="EUR">EUR (€)</option>
                    </SelectNative>
                  </div>
                </div>
                <Button loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
                  Update Localization
                </Button>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="security">
            <Card>
              <CardContent className="p-6 space-y-4 text-xs">
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <p className="font-semibold text-foreground">Enforce PII masking for non-privileged roles</p>
                    <p className="text-muted-foreground">Masks personal emails, phone numbers, and national IDs unless explicit PII permission is granted.</p>
                  </div>
                  <Switch defaultChecked />
                </div>
                <div className="flex items-center justify-between border-b border-border pb-3">
                  <div>
                    <p className="font-semibold text-foreground">Configured Integrations: Calendar & SSO</p>
                    <p className="text-muted-foreground">Only configured tenant integrations are displayed in module workflows.</p>
                  </div>
                  <Badge variant="success">Verified</Badge>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="audit">
            <Card>
              <CardContent className="p-6">
                <AuditTimeline
                  events={(auditQuery.data?.items ?? []).map((a) => ({
                    id: a.id,
                    actor: `${a.actorName} (${a.actorRole})`,
                    summary: `${a.action} · ${a.target}`,
                    timestamp: formatDateTime(a.timestamp, organization.timezone, organization.locale),
                    correlationId: a.correlationId,
                  }))}
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </div>
    </PermissionGuard>
  );
}

export function NotificationsCenterView() {
  const { organization } = useWorkspace();
  const queryClient = useQueryClient();
  const [categoryFilter, setCategoryFilter] = React.useState("all");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.notifications(organization.id),
    queryFn: () => apiClient.get<{ items: NotificationItem[] }>(`/api/v1/organizations/${organization.id}/notifications`),
  });

  const markReadMutation = useMutation({
    mutationFn: (id: string) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/notifications/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.notifications(organization.id) });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/notifications/read-all`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.notifications(organization.id) });
    },
  });

  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const filtered =
    categoryFilter === "all" ? data.items : data.items.filter((n) => n.category === categoryFilter);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notification Center"
        description={`Tenant-isolated alerts and workflow updates for ${organization.name}.`}
        actions={
          <Button variant="outline" size="sm" onClick={() => markAllMutation.mutate()}>
            Mark all as read
          </Button>
        }
      />

      <div className="flex flex-wrap gap-2">
        {["all", "billing", "lms", "reception", "staff_tasks"].map((cat) => (
          <Button
            key={cat}
            size="sm"
            variant={categoryFilter === cat ? "primary" : "outline"}
            onClick={() => setCategoryFilter(cat)}
            className="capitalize"
          >
            {cat.replace("_", " ")}
          </Button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Bell}
          title="You're all caught up"
          description="No notifications match this filter inside your active workspace."
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((n) => (
            <Card key={n.id} className={!n.read ? "border-primary/30 bg-primary-soft/15" : ""}>
              <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral" className="uppercase text-[10px]">{n.category.replace("_", " ")}</Badge>
                    {!n.read && <Badge variant="primary" className="text-[10px]">Unread</Badge>}
                    <span className="text-[11px] text-muted-foreground tabular-nums">
                      {formatDateTime(n.createdAt, organization.timezone, organization.locale)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-foreground">{n.title}</p>
                  <p className="text-xs text-muted-foreground">{n.message}</p>
                </div>
                <div className="flex items-center gap-2">
                  {n.href && (
                    <Button asChild variant="outline" size="sm">
                      <Link href={tenantPath(organization.slug, n.href)}>Open Record</Link>
                    </Button>
                  )}
                  {!n.read && (
                    <Button variant="ghost" size="sm" onClick={() => markReadMutation.mutate(n.id)}>
                      Mark read
                    </Button>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProfileSettingsView() {
  const { user, organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [name, setName] = React.useState(user.name);
  const [title, setTitle] = React.useState(user.title);

  const saveMutation = useMutation({
    mutationFn: () => apiClient.patch("/api/v1/me", { name, title }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.me });
      addToast({ title: "Profile updated", variant: "success" });
    },
    onError: (err) => {
      addToast({
        title: "Failed to update profile",
        description: err instanceof ApiClientError ? err.message : "Error saving profile.",
        variant: "danger",
      });
    },
  });

  return (
    <div className="space-y-6">
      <PageHeader title="My Profile & Active Session" description={`Signed in as ${user.email}`} />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Identity Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="profName">Display Name</Label>
              <Input id="profName" value={name} onChange={(e) => setName(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profTitle">Job Title</Label>
              <Input id="profTitle" value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <Button loading={saveMutation.isPending} onClick={() => saveMutation.mutate()}>
              Save Profile
            </Button>
          </CardContent>
        </Card>
        <DetailPanel
          title="Current Workspace Access"
          items={[
            { label: "Active Organization", value: organization.name },
            { label: "Assigned Roles", value: membership.roles.join(", ") },
            { label: "Session Transport", value: <span className="inline-flex items-center gap-1 text-success"><ShieldCheck className="h-3.5 w-3.5" /> HttpOnly Cookie</span> },
            { label: "Multi-Org Memberships", value: `${user.memberships.length} workspace(s)` },
          ]}
        />
      </div>
    </div>
  );
}
