"use client";

import * as React from "react";
import { useParams } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Settings2, ShieldAlert } from "lucide-react";
import { apiClient, apiRequest } from "@/lib/api/client";
import { MODULE_CATALOG } from "@/lib/entitlements";
import { queryKeys } from "@/lib/query/keys";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/formatting";
import { useUiStore } from "@/lib/store/ui-store";
import { AuditTimeline, DetailPanel, PageHeader, StatusBadge } from "@/components/data-display";
import { ErrorState, LoadingSkeleton } from "@/components/feedback";
import { Card, CardContent, CardHeader, CardTitle, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectNative } from "@/components/ui/input";
import {
  Checkbox,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/overlays";
import type {
  AuditEvent,
  BillingInvoice,
  EntitlementStatus,
  ModuleKey,
  OrganizationSummary,
  OrgMemberRecord,
  SubscriptionChangeRequest,
  SubscriptionDetail,
} from "@/types/core";
import type { PlatformPlanRecord } from "@/types/operations";

interface ModuleFormEntry {
  enabled: boolean;
  status: EntitlementStatus;
  expiresAt: string;
}

export default function PlatformOrgDetailPage() {
  const params = useParams<{ organizationId: string }>();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.platform.organizationDetail(params.organizationId),
    queryFn: () =>
      apiClient.get<{
        organization: OrganizationSummary;
        subscription: SubscriptionDetail;
        invoices: BillingInvoice[];
        members: OrgMemberRecord[];
        auditEvents: AuditEvent[];
        changeRequests?: SubscriptionChangeRequest[];
      }>(`/api/v1/platform/organizations/${params.organizationId}`),
  });

  const plansQuery = useQuery({
    queryKey: queryKeys.platform.plans,
    queryFn: () => apiClient.get<{ items: PlatformPlanRecord[] }>("/api/v1/platform/plans"),
  });

  const [subDialogOpen, setSubDialogOpen] = React.useState(false);
  const [planId, setPlanId] = React.useState("plan_professional");
  const [subStatus, setSubStatus] = React.useState<EntitlementStatus>("active");
  const [billingInterval, setBillingInterval] = React.useState<"monthly" | "annual">("monthly");
  const [currentPeriodEnd, setCurrentPeriodEnd] = React.useState("2027-01-01");
  const [seatLimit, setSeatLimit] = React.useState(50);
  const [storageLimitGb, setStorageLimitGb] = React.useState(100);
  const [studentLimit, setStudentLimit] = React.useState<string>("");
  const [moduleForm, setModuleForm] = React.useState<Record<ModuleKey, ModuleFormEntry>>(() =>
    Object.fromEntries(
      MODULE_CATALOG.map((m) => [m.key, { enabled: false, status: "active" as EntitlementStatus, expiresAt: "" }])
    ) as Record<ModuleKey, ModuleFormEntry>
  );

  const [invoiceDialogOpen, setInvoiceDialogOpen] = React.useState(false);
  const [invAmount, setInvAmount] = React.useState("299");
  const [invDescription, setInvDescription] = React.useState("");
  const [invDueAt, setInvDueAt] = React.useState("");
  const [invStatus, setInvStatus] = React.useState<"open" | "paid" | "failed" | "void">("open");

  const openManageSub = () => {
    if (!data) return;
    const { organization: org, subscription: sub } = data;
    setPlanId(sub?.planId ?? "plan_professional");
    setSubStatus(sub?.status ?? "active");
    setBillingInterval(sub?.billingInterval ?? "monthly");
    setCurrentPeriodEnd(sub?.currentPeriodEnd ?? "2027-01-01");
    setSeatLimit(sub?.limits?.seats ?? org.seatLimit);
    setStorageLimitGb(sub?.limits?.storageGb ?? org.storageLimitGb);
    setStudentLimit(sub?.limits?.students !== undefined ? String(sub.limits.students) : "");
    const nextModules = Object.fromEntries(
      MODULE_CATALOG.map((m) => {
        const existing = sub?.modules.find((em) => em.module === m.key);
        return [
          m.key,
          {
            enabled: Boolean(existing),
            status: existing?.status ?? ("active" as EntitlementStatus),
            expiresAt: existing?.expiresAt ?? "",
          },
        ];
      })
    ) as Record<ModuleKey, ModuleFormEntry>;
    setModuleForm(nextModules);
    setSubDialogOpen(true);
  };

  const invalidateOrg = () => {
    queryClient.invalidateQueries({ queryKey: queryKeys.platform.organizationDetail(params.organizationId) });
    queryClient.invalidateQueries({ queryKey: queryKeys.platform.organizations() });
    queryClient.invalidateQueries({ queryKey: queryKeys.platform.subscriptions });
    queryClient.invalidateQueries({ queryKey: queryKeys.platform.overview });
  };

  const saveSubMutation = useMutation({
    mutationFn: () => {
      const modules = MODULE_CATALOG.filter((m) => moduleForm[m.key].enabled).map((m) => ({
        module: m.key,
        status: moduleForm[m.key].status,
        ...(moduleForm[m.key].expiresAt ? { expiresAt: moduleForm[m.key].expiresAt } : {}),
      }));
      return apiRequest(`/api/v1/platform/organizations/${params.organizationId}/subscription`, {
        method: "PUT",
        body: JSON.stringify({
          planId,
          status: subStatus,
          billingInterval,
          currentPeriodEnd,
          seatLimit: Number(seatLimit),
          storageLimitGb: Number(storageLimitGb),
          ...(studentLimit.trim() !== "" ? { studentLimit: Number(studentLimit) } : {}),
          modules,
        }),
      });
    },
    onSuccess: () => {
      setSubDialogOpen(false);
      invalidateOrg();
      addToast({ title: "Subscription updated", variant: "success" });
    },
  });

  const createInvoiceMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/platform/organizations/${params.organizationId}/invoices`, {
        amount: Number(invAmount),
        description: invDescription,
        ...(invDueAt ? { dueAt: invDueAt } : {}),
        status: invStatus,
      }),
    onSuccess: () => {
      setInvoiceDialogOpen(false);
      setInvDescription("");
      invalidateOrg();
      addToast({ title: "Invoice created", variant: "success" });
    },
  });

  const updateInvoiceMutation = useMutation({
    mutationFn: ({ invoiceId, status }: { invoiceId: string; status: "paid" | "open" | "failed" | "void" }) =>
      apiClient.patch(`/api/v1/platform/invoices/${invoiceId}`, { status }),
    onSuccess: () => {
      invalidateOrg();
      addToast({ title: "Invoice status updated", variant: "success" });
    },
  });

  const resolveRequestMutation = useMutation({
    mutationFn: ({ id, action }: { id: string; action: "apply" | "reject" }) =>
      apiClient.post(`/api/v1/platform/change-requests/${id}/${action}`, {}),
    onSuccess: (_, vars) => {
      invalidateOrg();
      addToast({
        title: vars.action === "apply" ? "Change request applied" : "Change request rejected",
        variant: "success",
      });
    },
  });

  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState onRetry={() => refetch()} />;

  const { organization: org, subscription: sub, invoices, members, auditEvents, changeRequests = [] } = data;
  const pendingRequests = changeRequests.filter((r) => r.status === "pending");

  return (
    <div className="space-y-6">
      <PageHeader
        title={org.name}
        description={`${org.industry} · ${org.country} · Slug: ${org.slug}`}
        breadcrumbs={[
          { label: "Platform", href: "/platform" },
          { label: "Organizations", href: "/platform/organizations" },
          { label: org.name },
        ]}
        badge={<StatusBadge status={org.status} />}
      />

      <div className="flex items-center gap-2.5 rounded-[var(--radius-md)] border border-accent-border bg-accent-soft px-4 py-2.5 text-xs text-accent-foreground">
        <ShieldAlert className="h-4 w-4 shrink-0" />
        <span>
          <strong>Audited Platform Support View:</strong> Viewing tenant metadata only. Silent user impersonation is disabled.
        </span>
      </div>

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="subscription">Subscription & Invoices</TabsTrigger>
          <TabsTrigger value="modules">Enabled Modules & Usage</TabsTrigger>
          <TabsTrigger value="members">Members (Support View)</TabsTrigger>
          <TabsTrigger value="audit">Audit Events</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-4 lg:grid-cols-2">
          <DetailPanel
            title="Organization Metadata"
            items={[
              { label: "Organization ID", value: <span className="font-mono">{org.id}</span> },
              { label: "Owner", value: `${org.ownerName} (${org.ownerEmail})` },
              { label: "Timezone & Currency", value: `${org.timezone} · ${org.currency}` },
              { label: "Created", value: formatDate(org.createdAt) },
              { label: "Last Activity", value: formatDateTime(org.lastActivityAt, org.timezone) },
            ]}
          />
          <DetailPanel
            title="Capacity & Usage"
            items={[
              { label: "Seats Used", value: `${org.seatCount} / ${org.seatLimit}` },
              { label: "Storage Used", value: `${org.storageUsedGb} GB / ${org.storageLimitGb} GB` },
              ...(org.studentLimit
                ? [{ label: "LMS Students", value: `${org.studentCount ?? 0} / ${org.studentLimit}` }]
                : []),
            ]}
          />
        </TabsContent>

        <TabsContent value="subscription" className="space-y-4">
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button size="sm" variant="outline" onClick={openManageSub}>
              <Settings2 className="h-3.5 w-3.5" />
              Manage Subscription
            </Button>
            <Button size="sm" onClick={() => setInvoiceDialogOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Create Invoice
            </Button>
          </div>

          {pendingRequests.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Pending Change Requests ({pendingRequests.length})</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {pendingRequests.map((req) => (
                  <div key={req.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-foreground">
                        {req.planId} ({req.billingInterval}) · {req.modules.join(", ")}
                      </p>
                      <p className="text-muted-foreground">
                        Requested by {req.requestedByName} on {formatDate(req.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        loading={resolveRequestMutation.isPending}
                        onClick={() => resolveRequestMutation.mutate({ id: req.id, action: "reject" })}
                      >
                        Reject
                      </Button>
                      <Button
                        size="sm"
                        loading={resolveRequestMutation.isPending}
                        onClick={() => resolveRequestMutation.mutate({ id: req.id, action: "apply" })}
                      >
                        Apply Change
                      </Button>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          {sub && (
            <DetailPanel
              title="Active Subscription"
              items={[
                { label: "Plan", value: sub.planName },
                { label: "Status", value: <StatusBadge status={sub.status} /> },
                { label: "Billing Interval", value: sub.billingInterval },
                { label: "Monthly Total", value: formatCurrency(sub.monthlyTotal, sub.currency) },
                { label: "Period End", value: formatDate(sub.currentPeriodEnd) },
              ]}
            />
          )}

          <Card>
            <CardHeader>
              <CardTitle>Invoices Ledger</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {invoices.length === 0 ? (
                <p className="py-4 text-xs text-muted-foreground">No invoices recorded for this organization.</p>
              ) : (
                invoices.map((inv) => (
                  <div key={inv.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs">
                    <div>
                      <p className="font-semibold text-foreground">{inv.invoiceNumber}</p>
                      <p className="text-muted-foreground">
                        {inv.description} · Due {formatDate(inv.dueAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-medium tabular-nums">{formatCurrency(inv.amount, inv.currency)}</span>
                      <StatusBadge status={inv.status} />
                      {inv.status !== "paid" && (
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => updateInvoiceMutation.mutate({ invoiceId: inv.id, status: "paid" })}
                        >
                          Mark Paid
                        </Button>
                      )}
                      {inv.status === "open" && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => updateInvoiceMutation.mutate({ invoiceId: inv.id, status: "void" })}
                        >
                          Void
                        </Button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="modules">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {(sub?.modules ?? []).map((m) => (
              <Card key={m.module}>
                <CardContent className="flex items-center justify-between p-4">
                  <div>
                    <span className="text-sm font-semibold uppercase text-foreground">{m.module.replace("_", " ")}</span>
                    {m.expiresAt && (
                      <p className="text-[11px] text-muted-foreground">Expires {formatDate(m.expiresAt)}</p>
                    )}
                  </div>
                  <StatusBadge status={m.status} />
                </CardContent>
              </Card>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="members">
          <Card>
            <CardContent className="divide-y divide-border p-4">
              {members.map((m) => (
                <div key={m.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-medium text-foreground">{m.name}</p>
                    <p className="text-muted-foreground">{m.email} · {m.department}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {m.roles.map((r) => (
                      <Badge key={r} variant="neutral">{r}</Badge>
                    ))}
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="audit">
          <Card>
            <CardContent className="p-5">
              <AuditTimeline
                events={auditEvents.map((a) => ({
                  id: a.id,
                  actor: `${a.actorName} (${a.actorRole})`,
                  summary: `${a.action} → ${a.target}`,
                  timestamp: formatDateTime(a.timestamp),
                  correlationId: a.correlationId,
                }))}
              />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      <Dialog open={subDialogOpen} onOpenChange={setSubDialogOpen}>
        <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Manage Subscription — {org.name}</DialogTitle>
            <DialogDescription>Manually configure plan, limits, and module entitlements.</DialogDescription>
          </DialogHeader>
          <div className="grid gap-4 py-2 text-xs">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1">
                <Label>Plan</Label>
                <SelectNative value={planId} onChange={(e) => setPlanId(e.target.value)}>
                  {(plansQuery.data?.items ?? [
                    { id: "plan_starter", name: "Starter" },
                    { id: "plan_professional", name: "Professional" },
                    { id: "plan_enterprise", name: "Enterprise" },
                  ]).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </SelectNative>
              </div>
              <div className="space-y-1">
                <Label>Status</Label>
                <SelectNative value={subStatus} onChange={(e) => setSubStatus(e.target.value as EntitlementStatus)}>
                  <option value="active">Active</option>
                  <option value="trialing">Trialing</option>
                  <option value="past_due">Past Due</option>
                  <option value="suspended">Suspended</option>
                  <option value="expired">Expired</option>
                  <option value="cancelled">Cancelled</option>
                </SelectNative>
              </div>
              <div className="space-y-1">
                <Label>Interval</Label>
                <SelectNative
                  value={billingInterval}
                  onChange={(e) => setBillingInterval(e.target.value as "monthly" | "annual")}
                >
                  <option value="monthly">Monthly</option>
                  <option value="annual">Annual (-15%)</option>
                </SelectNative>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <div className="space-y-1">
                <Label>Period End</Label>
                <Input type="date" value={currentPeriodEnd} onChange={(e) => setCurrentPeriodEnd(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Seat Limit</Label>
                <Input type="number" value={seatLimit} onChange={(e) => setSeatLimit(Number(e.target.value))} />
              </div>
              <div className="space-y-1">
                <Label>Storage (GB)</Label>
                <Input type="number" value={storageLimitGb} onChange={(e) => setStorageLimitGb(Number(e.target.value))} />
              </div>
              <div className="space-y-1">
                <Label>Student Limit</Label>
                <Input
                  type="number"
                  placeholder="Optional"
                  value={studentLimit}
                  onChange={(e) => setStudentLimit(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Module Entitlements</Label>
              <div className="space-y-2 rounded-[var(--radius-md)] border border-border p-3">
                {MODULE_CATALOG.map((m) => {
                  const entry = moduleForm[m.key];
                  return (
                    <div key={m.key} className="grid items-center gap-2 sm:grid-cols-12">
                      <label className="flex items-center gap-2 sm:col-span-5 cursor-pointer">
                        <Checkbox
                          checked={entry.enabled}
                          onCheckedChange={(checked) =>
                            setModuleForm((prev) => ({
                              ...prev,
                              [m.key]: { ...prev[m.key], enabled: Boolean(checked) },
                            }))
                          }
                        />
                        <span className="font-medium text-foreground">{m.name}</span>
                      </label>
                      <div className="sm:col-span-3">
                        <SelectNative
                          disabled={!entry.enabled}
                          value={entry.status}
                          onChange={(e) =>
                            setModuleForm((prev) => ({
                              ...prev,
                              [m.key]: { ...prev[m.key], status: e.target.value as EntitlementStatus },
                            }))
                          }
                        >
                          <option value="active">Active</option>
                          <option value="trialing">Trialing</option>
                          <option value="past_due">Past Due</option>
                          <option value="suspended">Suspended</option>
                          <option value="expired">Expired</option>
                          <option value="cancelled">Cancelled</option>
                        </SelectNative>
                      </div>
                      <div className="sm:col-span-4">
                        <Input
                          type="date"
                          disabled={!entry.enabled}
                          value={entry.expiresAt}
                          onChange={(e) =>
                            setModuleForm((prev) => ({
                              ...prev,
                              [m.key]: { ...prev[m.key], expiresAt: e.target.value },
                            }))
                          }
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setSubDialogOpen(false)}>
              Cancel
            </Button>
            <Button loading={saveSubMutation.isPending} onClick={() => saveSubMutation.mutate()}>
              Save Subscription
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={invoiceDialogOpen} onOpenChange={setInvoiceDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create Manual Invoice</DialogTitle>
            <DialogDescription>Issue a subscription invoice record for {org.name}.</DialogDescription>
          </DialogHeader>
          <div className="space-y-3 py-2 text-xs">
            <div className="space-y-1">
              <Label>Amount ({org.currency})</Label>
              <Input type="number" value={invAmount} onChange={(e) => setInvAmount(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label>Description</Label>
              <Input
                placeholder="e.g. Professional Plan — Monthly Renewal"
                value={invDescription}
                onChange={(e) => setInvDescription(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Due Date (Optional)</Label>
                <Input type="date" value={invDueAt} onChange={(e) => setInvDueAt(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Initial Status</Label>
                <SelectNative
                  value={invStatus}
                  onChange={(e) => setInvStatus(e.target.value as "open" | "paid" | "failed" | "void")}
                >
                  <option value="open">Open</option>
                  <option value="paid">Paid</option>
                  <option value="failed">Failed</option>
                  <option value="void">Void</option>
                </SelectNative>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setInvoiceDialogOpen(false)}>
              Cancel
            </Button>
            <Button
              loading={createInvoiceMutation.isPending}
              disabled={!invDescription.trim()}
              onClick={() => createInvoiceMutation.mutate()}
            >
              Create Invoice
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
