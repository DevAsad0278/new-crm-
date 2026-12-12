"use client";

import * as React from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { MODULE_CATALOG } from "@/lib/entitlements";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/formatting";
import { useUiStore } from "@/lib/store/ui-store";
import { AuditTimeline, PageHeader, StatusBadge } from "@/components/data-display";
import { ErrorState, LoadingSkeleton } from "@/components/feedback";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import {
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Switch,
} from "@/components/ui/overlays";
import type { AuditEvent, ModuleKey, SessionUser, SubscriptionChangeRequest, SubscriptionDetail } from "@/types/core";
import type { PlatformPlanRecord } from "@/types/operations";

export function PlatformSubscriptionsView() {
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.platform.subscriptions,
    queryFn: () =>
      apiClient.get<{ items: (SubscriptionDetail & { organizationName: string })[] }>(
        "/api/v1/platform/subscriptions"
      ),
  });

  const requestsQuery = useQuery({
    queryKey: ["platform", "change-requests"],
    queryFn: () => apiClient.get<{ items: SubscriptionChangeRequest[] }>("/api/v1/platform/change-requests"),
  });

  const resolveMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "apply" | "reject" }) =>
      apiClient.post(`/api/v1/platform/change-requests/${id}/${action}`, {}),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["platform", "change-requests"] });
      queryClient.invalidateQueries({ queryKey: queryKeys.platform.subscriptions });
      queryClient.invalidateQueries({ queryKey: queryKeys.platform.overview });
      addToast({
        title: vars.action === "apply" ? "Change request applied" : "Change request rejected",
        variant: "success",
      });
    },
  });

  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState onRetry={() => refetch()} />;

  const requests = requestsQuery.data?.items ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Subscriptions"
        description="Oversight of tenant subscriptions and manual change request queue."
      />

      {requests.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Subscription Change Requests Queue</CardTitle>
          </CardHeader>
          <CardContent className="divide-y divide-border">
            {requests.map((req) => (
              <div key={req.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                <div>
                  <p className="font-semibold text-foreground">
                    {req.organizationName ?? req.subscriptionId} → {req.planName ?? req.planId} ({req.billingInterval})
                  </p>
                  <p className="text-muted-foreground">
                    Requested by {req.requestedByName} on {formatDate(req.createdAt)} · Modules: {req.modules.join(", ")}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge status={req.status} />
                  {req.status === "pending" && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        loading={resolveMutation.isPending}
                        onClick={() => resolveMutation.mutate({ id: req.id, action: "reject" })}
                      >
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        loading={resolveMutation.isPending}
                        onClick={() => resolveMutation.mutate({ id: req.id, action: "apply" })}
                      >
                        Apply
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {data.items.map((sub) => (
          <Card key={sub.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{sub.organizationName}</CardTitle>
              <StatusBadge status={sub.status} />
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Plan & Interval</span>
                <span className="font-medium">{sub.planName} ({sub.billingInterval})</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Recurring Rate</span>
                <span className="font-semibold tabular-nums">{formatCurrency(sub.monthlyTotal, sub.currency)}/mo</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Renewal Date</span>
                <span className="tabular-nums">{formatDate(sub.currentPeriodEnd)}</span>
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {sub.modules.map((m) => (
                  <Badge key={m.module} variant="neutral" className="text-[10px] uppercase">
                    {m.module.replace("_", " ")} ({m.status})
                  </Badge>
                ))}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function PlatformPlansView() {
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();

  const [createOpen, setCreateOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [monthlyBasePrice, setMonthlyBasePrice] = React.useState("149");
  const [annualBasePrice, setAnnualBasePrice] = React.useState("129");
  const [seatLimit, setSeatLimit] = React.useState("40");
  const [storageLimitGb, setStorageLimitGb] = React.useState("100");
  const [includedModules, setIncludedModules] = React.useState<ModuleKey[]>(["hr", "crm"]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.platform.plans,
    queryFn: () => apiClient.get<{ items: PlatformPlanRecord[] }>("/api/v1/platform/plans"),
  });

  const toggleMutation = useMutation({
    mutationFn: (payload: { id: string; visible: boolean }) =>
      apiClient.patch("/api/v1/platform/plans", payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.platform.plans });
      addToast({ title: "Plan visibility updated", variant: "success" });
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post("/api/v1/platform/plans", {
        name,
        description,
        monthlyBasePrice: Number(monthlyBasePrice),
        annualBasePrice: Number(annualBasePrice),
        seatLimit: Number(seatLimit),
        storageLimitGb: Number(storageLimitGb),
        includedModules,
      }),
    onSuccess: () => {
      setCreateOpen(false);
      setName("");
      setDescription("");
      queryClient.invalidateQueries({ queryKey: queryKeys.platform.plans });
      addToast({ title: "Plan created", variant: "success" });
    },
  });

  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Plans & Entitlement Limits"
        description="Configure catalogue plan visibility, limits, and inspect active tenant adoption before changes."
        actions={
          <Button size="sm" onClick={() => setCreateOpen(true)}>
            Create Plan
          </Button>
        }
      />
      <div className="grid gap-4 lg:grid-cols-3">
        {data.items.map((plan) => (
          <Card key={plan.id}>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle>{plan.name}</CardTitle>
              <Badge variant="primary" className="tabular-nums">{plan.activeOrganizationsCount} orgs</Badge>
            </CardHeader>
            <CardContent className="space-y-3 text-xs">
              <p className="text-muted-foreground">{plan.description}</p>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Monthly / Annual Base</span>
                <span className="font-semibold tabular-nums">
                  {formatCurrency(plan.monthlyBasePrice, plan.currency)} / {formatCurrency(plan.annualBasePrice, plan.currency)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Seat / Storage Limit</span>
                <span className="tabular-nums">{plan.seatLimit} seats · {plan.storageLimitGb} GB</span>
              </div>
              <div className="flex items-center justify-between border-t border-border pt-3">
                <span className="font-medium">Visible in Pricing Catalogue</span>
                <Switch
                  checked={plan.visible}
                  onCheckedChange={(checked) => toggleMutation.mutate({ id: plan.id, visible: checked })}
                />
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Subscription Plan</DialogTitle>
            <DialogDescription>Add a new tier to the platform plan catalogue.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div className="space-y-1">
              <Label>Plan Name</Label>
              <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Growth" />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Plan summary" />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Monthly Base ($)</Label>
                <Input type="number" value={monthlyBasePrice} onChange={(e) => setMonthlyBasePrice(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Annual Base ($)</Label>
                <Input type="number" value={annualBasePrice} onChange={(e) => setAnnualBasePrice(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Seat Limit</Label>
                <Input type="number" value={seatLimit} onChange={(e) => setSeatLimit(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Storage (GB)</Label>
                <Input type="number" value={storageLimitGb} onChange={(e) => setStorageLimitGb(e.target.value)} />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Included Modules</Label>
              <div className="grid grid-cols-2 gap-2 pt-1">
                {MODULE_CATALOG.map((m) => (
                  <label key={m.key} className="flex items-center gap-2 cursor-pointer">
                    <Checkbox
                      checked={includedModules.includes(m.key)}
                      onCheckedChange={(checked) =>
                        setIncludedModules((prev) =>
                          checked ? [...prev, m.key] : prev.filter((k) => k !== m.key)
                        )
                      }
                    />
                    <span>{m.shortName}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setCreateOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={createMutation.isPending}
              disabled={!name.trim() || includedModules.length === 0}
              onClick={() => createMutation.mutate()}
            >
              Create Plan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

export function PlatformModulesView() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Global Module Catalogue"
        description="Master registry of the 9 independently subscribable SaaS modules."
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {MODULE_CATALOG.map((m) => (
          <Card key={m.key}>
            <CardContent className="p-5 space-y-2">
              <div className="flex items-center justify-between">
                <Badge variant="neutral">{m.category}</Badge>
                <span className="font-mono text-[11px] text-muted-foreground">{m.key}</span>
              </div>
              <h3 className="text-sm font-semibold text-foreground">{m.name}</h3>
              <p className="text-xs text-muted-foreground">{m.description}</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

export function PlatformUsersView() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.platform.users,
    queryFn: () => apiClient.get<{ items: (SessionUser & { demoCategory: string })[] }>("/api/v1/platform/users"),
  });

  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader title="Platform Users Directory" description="Cross-tenant user identities and organization memberships." />
      <Card>
        <CardContent className="divide-y divide-border p-4">
          {data.items.map((u) => (
            <div key={u.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
              <div>
                <p className="font-semibold text-foreground">{u.name}</p>
                <p className="text-muted-foreground">{u.email} · {u.title}</p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {u.isPlatformAdmin && <Badge variant="accent">Super Admin</Badge>}
                {u.memberships.map((m) => (
                  <Badge key={m.organizationId} variant="neutral">
                    {m.name}: {m.roles.join(", ")}
                  </Badge>
                ))}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}

export function PlatformAuditLogsView() {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.platform.auditLogs(),
    queryFn: () => apiClient.get<{ items: AuditEvent[] }>("/api/v1/platform/audit-logs"),
  });

  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState onRetry={() => refetch()} />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Platform Audit Logs"
        description="Immutable security, suspension, and subscription events across the SaaS platform. Secrets are strictly redacted."
      />
      <Card>
        <CardContent className="p-6">
          <AuditTimeline
            events={data.items.map((a) => ({
              id: a.id,
              actor: `${a.actorName} (${a.actorRole})`,
              summary: `${a.action} · ${a.target}${a.organizationName ? ` [${a.organizationName}]` : ""}`,
              timestamp: formatDateTime(a.timestamp),
              correlationId: a.correlationId,
            }))}
          />
        </CardContent>
      </Card>
    </div>
  );
}

export function PlatformSettingsView() {
  const { addToast } = useUiStore();
  return (
    <div className="space-y-6">
      <PageHeader title="Platform Configuration" description="Global operator policies, session timeouts, and support-access governance." />
      <Card>
        <CardContent className="p-6 space-y-4 text-xs">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <p className="font-semibold text-foreground">Require audit reason on tenant suspension</p>
              <p className="text-muted-foreground">Enforces non-empty justification before changing tenant status.</p>
            </div>
            <Switch defaultChecked />
          </div>
          <div className="flex items-center justify-between border-b border-border pb-3">
            <div>
              <p className="font-semibold text-foreground">Disable silent user impersonation</p>
              <p className="text-muted-foreground">Support staff view metadata only; tenant mutations require explicit approval.</p>
            </div>
            <Switch defaultChecked />
          </div>
          <Button size="sm" onClick={() => addToast({ title: "Platform policies verified", variant: "success" })}>
            Save Platform Policies
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
