"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Briefcase, CalendarClock, DollarSign, Plus, TrendingUp } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { hasPermission, maskEmail, maskPhone } from "@/lib/permissions";
import { formatCurrency, formatDate, formatDateTime } from "@/lib/formatting";
import { useUiStore } from "@/lib/store/ui-store";
import { tenantPath } from "@/lib/utils";
import { useWorkspace } from "@/components/shell/workspace-context";
import { ModuleAccessGuard, PermissionGuard, useCanAccessModule } from "@/components/access";
import { ModuleNavigation } from "@/components/shell";
import { AuditTimeline, ChartCard, DataTable, DetailPanel, PageHeader, StatCard, StatusBadge } from "@/components/data-display";
import { DrawerForm, PrivacyNoticeBanner } from "@/components/forms";
import { ErrorState, LoadingSkeleton } from "@/components/feedback";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectNative, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/overlays";
import type { CrmActivityRecord, CrmCompanyRecord, CrmContactRecord, CrmLeadRecord, LeadStage } from "@/types/crm-recruitment";

const STAGES: { key: LeadStage; label: string }[] = [
  { key: "new", label: "New" },
  { key: "contacted", label: "Contacted" },
  { key: "qualified", label: "Qualified" },
  { key: "proposal", label: "Proposal" },
  { key: "won", label: "Won" },
];

export function CrmDashboardView() {
  const { organization } = useWorkspace();
  const canAccess = useCanAccessModule("crm");
  const leadsQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "crm", "leads"),
    queryFn: () => apiClient.get<{ items: CrmLeadRecord[] }>(`/api/v1/organizations/${organization.id}/crm/leads`),
    enabled: canAccess,
  });
  const actsQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "crm", "activities"),
    queryFn: () => apiClient.get<{ items: CrmActivityRecord[] }>(`/api/v1/organizations/${organization.id}/crm/activities`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="crm">{null}</ModuleAccessGuard>;
  if (leadsQuery.isLoading || actsQuery.isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (leadsQuery.error || !leadsQuery.data) return <ErrorState error={leadsQuery.error} onRetry={() => leadsQuery.refetch()} />;

  const leads = leadsQuery.data.items;
  const openLeads = leads.filter((l) => l.stage !== "won" && l.stage !== "lost");
  const pipelineVal = openLeads.reduce((s, l) => s + l.estimatedValue, 0);
  const wonCount = leads.filter((l) => l.stage === "won").length;
  const convRate = leads.length ? Math.round((wonCount / leads.length) * 100) : 0;
  const stageData = STAGES.map((st) => ({
    stage: st.label,
    count: leads.filter((l) => l.stage === st.key).length,
  }));

  return (
    <ModuleAccessGuard moduleKey="crm">
      <ModuleNavigation moduleKey="crm" />
      <PageHeader
        title="CRM & Commercial Pipeline"
        description={`Open pipeline, follow-ups, and conversion analytics for ${organization.name}.`}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Open Opportunities" value={openLeads.length} hint={`${leads.length} total leads`} icon={Briefcase} />
        <StatCard label="Pipeline Value (API)" value={formatCurrency(pipelineVal, organization.currency)} hint="Active stages" icon={DollarSign} />
        <StatCard label="Conversion Rate" value={`${convRate}%`} hint={`${wonCount} closed won`} icon={TrendingUp} />
        <StatCard label="Follow-ups Due" value={(actsQuery.data?.items ?? []).filter((a) => a.status !== "completed").length} hint="Scheduled activities" icon={CalendarClock} />
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartCard title="Leads by Stage" description="Current distribution across pipeline stages">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stageData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6DF" vertical={false} />
                <XAxis dataKey="stage" tick={{ fontSize: 11, fill: "#55625C" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#55625C" }} />
                <Tooltip />
                <Bar dataKey="count" fill="#144334" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Upcoming & Overdue Follow-Ups</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {(actsQuery.data?.items ?? []).map((act) => (
                <div key={act.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-foreground">{act.subject}</p>
                    <p className="text-muted-foreground">{act.leadName} · {formatDateTime(act.dueAt, organization.timezone)}</p>
                  </div>
                  <StatusBadge status={act.status} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </ModuleAccessGuard>
  );
}

export function CrmLeadsView() {
  const { organization, membership } = useWorkspace();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canCreate = hasPermission(membership, "crm.lead.create");
  const canViewPii = hasPermission(membership, "crm.contact.pii");
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [name, setName] = React.useState("");
  const [company, setCompany] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [value, setValue] = React.useState("25000");

  const canAccess = useCanAccessModule("crm");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "crm", "leads"),
    queryFn: () => apiClient.get<{ items: CrmLeadRecord[] }>(`/api/v1/organizations/${organization.id}/crm/leads`),
    enabled: canAccess,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/crm/leads`, {
        name,
        company,
        email,
        estimatedValue: Number(value),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "crm", "leads") });
      setDrawerOpen(false);
      setName("");
      setCompany("");
      setEmail("");
      addToast({ title: "Lead created", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="crm">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const columns: ColumnDef<CrmLeadRecord, unknown>[] = [
    {
      accessorKey: "name",
      header: "Lead",
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-foreground">{row.original.name}</p>
          <p className="text-[11px] text-muted-foreground">{row.original.company}</p>
        </div>
      ),
    },
    {
      id: "contact",
      header: "Contact",
      cell: ({ row }) => (
        <div className="text-[11px] text-muted-foreground">
          <p>{canViewPii ? row.original.email : maskEmail(row.original.email)}</p>
          <p>{canViewPii ? row.original.phone : maskPhone(row.original.phone)}</p>
        </div>
      ),
    },
    { accessorKey: "ownerName", header: "Owner" },
    { accessorKey: "stage", header: "Stage", cell: ({ row }) => <StatusBadge status={row.original.stage} /> },
    {
      accessorKey: "estimatedValue",
      header: "Value",
      cell: ({ row }) => <span className="font-semibold tabular-nums">{formatCurrency(row.original.estimatedValue, row.original.currency)}</span>,
    },
    { accessorKey: "nextFollowUpAt", header: "Next Follow-up", cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.nextFollowUpAt)}</span> },
  ];

  return (
    <ModuleAccessGuard moduleKey="crm">
      <ModuleNavigation moduleKey="crm" />
      <PageHeader
        title="Leads"
        description="Track inbound and outbound prospects with permission-controlled contact details."
        actions={
          canCreate ? (
            <Button size="sm" onClick={() => setDrawerOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Lead
            </Button>
          ) : null
        }
      />
      {!canViewPii && <PrivacyNoticeBanner message="Direct email and phone fields are masked without crm.contact.pii permission." />}

      <DataTable
        data={data.items}
        columns={columns}
        searchPlaceholder="Search lead name, company, or owner..."
        onRowClick={(lead) => router.push(tenantPath(organization.slug, `/crm/leads/${lead.id}`))}
      />

      <DrawerForm
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Create CRM lead"
        footer={
          <>
            <Button variant="outline" onClick={() => setDrawerOpen(false)}>Cancel</Button>
            <Button disabled={!name.trim() || !company.trim()} loading={createMutation.isPending} onClick={() => createMutation.mutate()}>
              Save Lead
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Contact Name</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Oliver Grant" />
          </div>
          <div className="space-y-1.5">
            <Label>Company</Label>
            <Input value={company} onChange={(e) => setCompany(e.target.value)} placeholder="Kestrel Manufacturing" />
          </div>
          <div className="space-y-1.5">
            <Label>Email</Label>
            <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="oliver@example.com" />
          </div>
          <div className="space-y-1.5">
            <Label>Estimated Value ({organization.currency})</Label>
            <Input type="number" value={value} onChange={(e) => setValue(e.target.value)} />
          </div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

export function CrmPipelineView() {
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canMove = hasPermission(membership, "crm.lead.assign");
  const [viewMode, setViewMode] = React.useState<"kanban" | "table">("kanban");

  const canAccess = useCanAccessModule("crm");
  const queryKey = queryKeys.org.moduleData(organization.id, "crm", "leads");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => apiClient.get<{ items: CrmLeadRecord[] }>(`/api/v1/organizations/${organization.id}/crm/leads`),
    enabled: canAccess,
  });

  const moveStageMutation = useMutation({
    mutationFn: ({ leadId, stage }: { leadId: string; stage: LeadStage }) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/crm/leads/${leadId}`, { stage }),
    onMutate: async ({ leadId, stage }) => {
      await queryClient.cancelQueries({ queryKey });
      const prev = queryClient.getQueryData<{ items: CrmLeadRecord[] }>(queryKey);
      if (prev) {
        queryClient.setQueryData<{ items: CrmLeadRecord[] }>(queryKey, {
          items: prev.items.map((l) => (l.id === leadId ? { ...l, stage } : l)),
        });
      }
      return { prev };
    },
    onError: (_, __, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(queryKey, ctx.prev);
      addToast({ title: "Stage change rolled back", description: "Server rejected stage update.", variant: "danger" });
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="crm">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="crm">
      <ModuleNavigation moduleKey="crm" />
      <PageHeader
        title="Sales Pipeline"
        description="Drag cards or use the keyboard stage selector. Optimistic moves roll back automatically if the server rejects."
        actions={
          <div className="inline-flex rounded-[var(--radius-sm)] border border-border bg-surface p-1">
            <Button size="sm" variant={viewMode === "kanban" ? "primary" : "ghost"} onClick={() => setViewMode("kanban")}>
              Kanban
            </Button>
            <Button size="sm" variant={viewMode === "table" ? "primary" : "ghost"} onClick={() => setViewMode("table")}>
              Table
            </Button>
          </div>
        }
      />

      {viewMode === "kanban" ? (
        <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
          {STAGES.map((stage) => {
            const items = data.items.filter((l) => l.stage === stage.key);
            const total = items.reduce((s, i) => s + i.estimatedValue, 0);
            return (
              <div
                key={stage.key}
                onDragOver={(e) => canMove && e.preventDefault()}
                onDrop={(e) => {
                  if (!canMove) return;
                  const leadId = e.dataTransfer.getData("text/plain");
                  if (leadId) moveStageMutation.mutate({ leadId, stage: stage.key });
                }}
                className="flex flex-col rounded-[var(--radius-md)] border border-border bg-surface-subtle p-3 min-h-[340px]"
              >
                <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                  <div>
                    <p className="text-xs font-semibold text-foreground">{stage.label}</p>
                    <p className="text-[11px] text-muted-foreground tabular-nums">
                      {formatCurrency(total, organization.currency)}
                    </p>
                  </div>
                  <Badge variant="neutral" className="tabular-nums">{items.length}</Badge>
                </div>

                <div className="space-y-2.5">
                  {items.map((lead) => (
                    <Card
                      key={lead.id}
                      draggable={canMove}
                      onDragStart={(e) => e.dataTransfer.setData("text/plain", lead.id)}
                      className="cursor-grab active:cursor-grabbing"
                    >
                      <CardContent className="p-3 space-y-2 text-xs">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="font-semibold text-foreground">{lead.name}</p>
                            <p className="text-[11px] text-muted-foreground">{lead.company}</p>
                          </div>
                          <Badge variant={lead.priority === "high" ? "accent" : "neutral"} className="text-[10px]">
                            {lead.priority}
                          </Badge>
                        </div>
                        <p className="font-semibold text-primary tabular-nums">
                          {formatCurrency(lead.estimatedValue, lead.currency)}
                        </p>
                        {canMove && (
                          <SelectNative
                            aria-label={`Change stage for ${lead.name}`}
                            value={lead.stage}
                            onChange={(e) =>
                              moveStageMutation.mutate({
                                leadId: lead.id,
                                stage: e.target.value as LeadStage,
                              })
                            }
                            className="h-7 text-[11px]"
                          >
                            {STAGES.map((opt) => (
                              <option key={opt.key} value={opt.key}>{opt.label}</option>
                            ))}
                          </SelectNative>
                        )}
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <CrmLeadsView />
      )}
    </ModuleAccessGuard>
  );
}

export function CrmLeadDetailView() {
  const params = useParams<{ leadId: string }>();
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [note, setNote] = React.useState("");
  const canViewPii = hasPermission(membership, "crm.contact.pii");

  const canAccess = useCanAccessModule("crm");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "crm", `lead-${params.leadId}`),
    queryFn: () => apiClient.get<{ lead: CrmLeadRecord }>(`/api/v1/organizations/${organization.id}/crm/leads/${params.leadId}`),
    enabled: canAccess,
  });

  const addNoteMutation = useMutation({
    mutationFn: () =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/crm/leads/${params.leadId}`, { note }),
    onSuccess: () => {
      setNote("");
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "crm", `lead-${params.leadId}`) });
      addToast({ title: "Activity note logged", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="crm">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const lead = data.lead;

  return (
    <ModuleAccessGuard moduleKey="crm">
      <ModuleNavigation moduleKey="crm" />
      <PageHeader
        title={lead.name}
        description={`${lead.company} · Owner: ${lead.ownerName}`}
        breadcrumbs={[
          { label: "CRM", href: tenantPath(organization.slug, "/crm") },
          { label: "Leads", href: tenantPath(organization.slug, "/crm/leads") },
          { label: lead.name },
        ]}
        badge={<StatusBadge status={lead.stage} />}
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-5 space-y-4">
          <DetailPanel
            title="Contact & Deal Details"
            items={[
              { label: "Company", value: lead.company },
              { label: "Email", value: canViewPii ? lead.email : maskEmail(lead.email) },
              { label: "Phone", value: canViewPii ? lead.phone : maskPhone(lead.phone) },
              { label: "Estimated Value", value: formatCurrency(lead.estimatedValue, lead.currency) },
              { label: "Source", value: lead.source },
              { label: "Next Follow-up", value: formatDate(lead.nextFollowUpAt) },
            ]}
          />
          <Card>
            <CardHeader>
              <CardTitle>Pipeline Stage History</CardTitle>
            </CardHeader>
            <CardContent>
              <AuditTimeline
                events={lead.stageHistory.map((h, i) => ({
                  id: String(i),
                  actor: h.changedBy,
                  summary: `Moved to ${h.stage}`,
                  timestamp: formatDateTime(h.changedAt, organization.timezone),
                }))}
              />
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Notes & Communication Timeline</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Log call outcome or next step..." />
                <Button size="sm" disabled={!note.trim()} loading={addNoteMutation.isPending} onClick={() => addNoteMutation.mutate()}>
                  Log Note
                </Button>
              </div>
              <div className="divide-y divide-border">
                {lead.notes.length === 0 ? (
                  <p className="text-xs text-muted-foreground">No notes logged yet.</p>
                ) : (
                  lead.notes.map((n) => (
                    <div key={n.id} className="py-3 text-xs">
                      <div className="flex justify-between">
                        <span className="font-semibold">{n.authorName}</span>
                        <span className="text-muted-foreground">{formatDateTime(n.createdAt, organization.timezone)}</span>
                      </div>
                      <p className="mt-1 text-foreground">{n.body}</p>
                    </div>
                  ))
                )}
              </div>
            </CardContent>
          </Card>
        </div>
      </div>
    </ModuleAccessGuard>
  );
}

interface CrmSecondaryItem {
  id: string;
  name?: string;
  subject?: string;
  status?: string;
  stage?: string;
  company?: string;
  role?: string;
  industry?: string;
  leadName?: string;
  totalPipelineValue?: number;
  openDeals?: number;
  currency?: string;
}

interface CrmAutomationRule {
  id: string;
  key: string;
  name: string;
  description: string;
  enabled: boolean;
}

interface CrmReportsResponse {
  currency: string;
  totalLeads: number;
  openLeads: number;
  wonLeads: number;
  lostLeads: number;
  totalPipelineValue: number;
  wonValue: number;
  conversionRate: number;
  byStage: { stage: string; count: number; value: number }[];
  bySource: { source: string; count: number; value: number }[];
}

export function CrmSecondaryView({ kind }: { kind: "contacts" | "companies" | "tasks" | "activities" | "reports" | "automation" }) {
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canCreate = hasPermission(membership, "crm.lead.create");
  const canAssign = hasPermission(membership, "crm.lead.assign");
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [subject, setSubject] = React.useState("");
  const [leadName, setLeadName] = React.useState("");

  const canAccess = useCanAccessModule("crm");

  const automationQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "crm", "automation"),
    queryFn: () =>
      apiClient.get<{ items: CrmAutomationRule[] }>(
        `/api/v1/organizations/${organization.id}/crm/automation`,
      ),
    enabled: canAccess && kind === "automation",
  });

  const toggleRuleMutation = useMutation({
    mutationFn: ({ id, enabled }: { id: string; enabled: boolean }) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/crm/automation/${id}`, { enabled }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "crm", "automation") });
      addToast({ title: "Automation rule updated", variant: "success" });
    },
  });

  const reportsQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "crm", "reports"),
    queryFn: () =>
      apiClient.get<CrmReportsResponse>(`/api/v1/organizations/${organization.id}/crm/reports`),
    enabled: canAccess && kind === "reports",
  });

  const endpoint =
    kind === "contacts"
      ? "contacts"
      : kind === "companies"
        ? "companies"
        : kind === "tasks"
          ? "tasks"
          : "activities";

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "crm", kind),
    queryFn: () =>
      apiClient.get<{ items: CrmSecondaryItem[] }>(
        `/api/v1/organizations/${organization.id}/crm/${endpoint}`,
      ),
    enabled: canAccess && kind !== "automation" && kind !== "reports",
  });

  const createActivityMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/crm/${kind === "tasks" ? "tasks" : "activities"}`, {
        ...(kind === "tasks" ? {} : { type: "call" }),
        subject,
        leadName: leadName || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "crm", kind) });
      setDrawerOpen(false);
      setSubject("");
      setLeadName("");
      addToast({ title: kind === "tasks" ? "Task created" : "Activity logged", variant: "success" });
    },
  });

  const completeActivityMutation = useMutation({
    mutationFn: (id: string) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/crm/${kind === "tasks" ? "tasks" : "activities"}/${id}`, {
        status: "completed",
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "crm", kind) });
      addToast({ title: "Marked as completed", variant: "success" });
    },
  });

  if (kind === "automation") {
    return (
      <ModuleAccessGuard moduleKey="crm" requiredPermissions={["crm.automation.manage"]}>
        <ModuleNavigation moduleKey="crm" />
        <PermissionGuard permission="crm.automation.manage" mode="page">
          <PageHeader title="CRM Automation Rules" description="Configure automated lead assignment and follow-up reminders." />
          {automationQuery.isLoading ? (
            <LoadingSkeleton variant="table" />
          ) : automationQuery.error || !automationQuery.data ? (
            <ErrorState error={automationQuery.error} onRetry={() => automationQuery.refetch()} />
          ) : (
            <Card>
              <CardContent className="p-6 divide-y divide-border text-xs">
                {automationQuery.data.items.map((rule) => (
                  <div key={rule.id} className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
                    <div>
                      <p className="font-semibold">{rule.name}</p>
                      <p className="text-muted-foreground">{rule.description}</p>
                    </div>
                    <Switch
                      checked={rule.enabled}
                      disabled={toggleRuleMutation.isPending}
                      onCheckedChange={(checked) => toggleRuleMutation.mutate({ id: rule.id, enabled: checked })}
                    />
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </PermissionGuard>
      </ModuleAccessGuard>
    );
  }

  if (kind === "reports") {
    if (!canAccess) return <ModuleAccessGuard moduleKey="crm">{null}</ModuleAccessGuard>;
    if (reportsQuery.isLoading) return <LoadingSkeleton variant="dashboard" />;
    if (reportsQuery.error || !reportsQuery.data) {
      return <ErrorState error={reportsQuery.error} onRetry={() => reportsQuery.refetch()} />;
    }
    const r = reportsQuery.data;
    return (
      <ModuleAccessGuard moduleKey="crm">
        <ModuleNavigation moduleKey="crm" />
        <PageHeader title="CRM Reports" description={`Commercial pipeline & conversion analytics for ${organization.name}`} />
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Leads" value={r.totalLeads} hint={`${r.openLeads} open`} icon={Briefcase} />
          <StatCard label="Open Pipeline" value={formatCurrency(r.totalPipelineValue, r.currency)} icon={DollarSign} />
          <StatCard label="Closed Won Value" value={formatCurrency(r.wonValue, r.currency)} hint={`${r.wonLeads} deals won`} icon={TrendingUp} />
          <StatCard label="Conversion Rate" value={`${r.conversionRate}%`} icon={CalendarClock} />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Card>
            <CardHeader><CardTitle>Pipeline by Stage</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border text-xs">
              {r.byStage.map((s) => (
                <div key={s.stage} className="flex items-center justify-between py-2.5">
                  <StatusBadge status={s.stage} />
                  <span className="tabular-nums font-semibold">{s.count} leads · {formatCurrency(s.value, r.currency)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader><CardTitle>Leads by Source</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border text-xs">
              {r.bySource.map((s) => (
                <div key={s.source} className="flex items-center justify-between py-2.5">
                  <span className="font-semibold">{s.source}</span>
                  <span className="tabular-nums text-muted-foreground">{s.count} leads · {formatCurrency(s.value, r.currency)}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </ModuleAccessGuard>
    );
  }

  if (!canAccess) return <ModuleAccessGuard moduleKey="crm">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const showActivityCreate = (kind === "tasks" || kind === "activities") && canCreate;

  return (
    <ModuleAccessGuard moduleKey="crm">
      <ModuleNavigation moduleKey="crm" />
      <PageHeader
        title={`CRM ${kind.charAt(0).toUpperCase() + kind.slice(1)}`}
        description={`Scoped to ${organization.name}`}
        actions={
          showActivityCreate ? (
            <Button size="sm" onClick={() => setDrawerOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              {kind === "tasks" ? "New Task" : "Log Activity"}
            </Button>
          ) : null
        }
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.items.map((item) => (
          <Card key={item.id}>
            <CardContent className="p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-foreground">{item.name ?? item.subject}</span>
                {item.status && <StatusBadge status={item.status} />}
                {item.stage && <StatusBadge status={item.stage} />}
              </div>
              <p className="text-muted-foreground">
                {item.company ? `${item.company} · ` : ""}
                {item.role ?? item.industry ?? item.leadName ?? ""}
              </p>
              {item.totalPipelineValue !== undefined && (
                <p className="font-semibold tabular-nums">
                  {formatCurrency(item.totalPipelineValue, item.currency)} ({item.openDeals} open deals)
                </p>
              )}
              {(kind === "tasks" || kind === "activities") && canAssign && item.status !== "completed" && (
                <Button
                  size="sm"
                  variant="outline"
                  disabled={completeActivityMutation.isPending}
                  onClick={() => completeActivityMutation.mutate(item.id)}
                >
                  Mark Completed
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>

      <DrawerForm
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title={kind === "tasks" ? "New CRM Task" : "Log CRM Activity"}
        footer={
          <>
            <Button variant="outline" onClick={() => setDrawerOpen(false)}>Cancel</Button>
            <Button
              disabled={!subject.trim()}
              loading={createActivityMutation.isPending}
              onClick={() => createActivityMutation.mutate()}
            >
              Save
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Subject</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="Follow up on proposal" />
          </div>
          <div className="space-y-1.5">
            <Label>Lead Name (optional)</Label>
            <Input value={leadName} onChange={(e) => setLeadName(e.target.value)} placeholder="Claire Ashworth" />
          </div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}
