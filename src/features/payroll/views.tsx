"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, CheckCircle2, DollarSign, FileSpreadsheet, Plus, ShieldCheck, Wallet } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { hasPermission } from "@/lib/permissions";
import { formatCurrency, formatDate } from "@/lib/formatting";
import { useUiStore } from "@/lib/store/ui-store";
import { tenantPath } from "@/lib/utils";
import { useWorkspace } from "@/components/shell/workspace-context";
import { ModuleAccessGuard, useCanAccessModule } from "@/components/access";
import { ModuleNavigation } from "@/components/shell";
import { DataTable, DetailPanel, PageHeader, StatCard, StatusBadge } from "@/components/data-display";
import { ConfirmDialog, ErrorState, LoadingSkeleton } from "@/components/feedback";
import { DrawerForm, PrivacyNoticeBanner } from "@/components/forms";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import type { DeductionRuleRecord, PayrollRunRecord, PayslipRecord, SalaryStructureRecord } from "@/types/hr-payroll";

export function PayrollDashboardView() {
  const { organization, membership } = useWorkspace();
  const router = useRouter();
  const canManageRuns = hasPermission(membership, "payroll.read");
  const canAccess = useCanAccessModule("payroll");

  const runsQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "payroll", "runs"),
    queryFn: () => apiClient.get<{ items: PayrollRunRecord[] }>(`/api/v1/organizations/${organization.id}/payroll/runs`),
    enabled: canAccess && canManageRuns,
  });

  const payslipsQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "payroll", "payslips"),
    queryFn: () => apiClient.get<{ items: PayslipRecord[] }>(`/api/v1/organizations/${organization.id}/payroll/payslips`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="payroll">{null}</ModuleAccessGuard>;
  if (!canManageRuns) {
    return <PayslipsView />;
  }

  if (runsQuery.isLoading || payslipsQuery.isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (runsQuery.error || !runsQuery.data) return <ErrorState error={runsQuery.error} onRetry={() => runsQuery.refetch()} />;

  const latestRun = runsQuery.data.items[0];

  return (
    <ModuleAccessGuard moduleKey="payroll">
      <ModuleNavigation moduleKey="payroll" />
      <PageHeader
        title="Payroll Operations"
        description="Review server-calculated payroll totals, exceptions, and multi-stage approval status."
        actions={
          latestRun ? (
            <Button size="sm" onClick={() => router.push(tenantPath(organization.slug, `/payroll/runs/${latestRun.id}`))}>
              Review {latestRun.periodLabel} Run
            </Button>
          ) : null
        }
      />

      <PrivacyNoticeBanner message="Payroll totals, statutory taxes, and net pay are strictly calculated on the server. The browser captures approvals and displays authoritative totals." />

      {latestRun && (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Current Period Gross" value={formatCurrency(latestRun.grossTotal, latestRun.currency)} hint={latestRun.periodLabel} icon={DollarSign} />
          <StatCard label="Total Deductions" value={formatCurrency(latestRun.deductionsTotal, latestRun.currency)} hint="Taxes & benefits" icon={FileSpreadsheet} />
          <StatCard label="Server Net Pay" value={formatCurrency(latestRun.netTotal, latestRun.currency)} hint={`${latestRun.employeeCount} employees`} icon={Wallet} />
          <StatCard
            label="Run Exceptions"
            value={latestRun.exceptionsCount}
            trend={latestRun.exceptionsCount > 0 ? "Review needed" : "Clean"}
            trendTone={latestRun.exceptionsCount > 0 ? "warning" : "success"}
            icon={AlertTriangle}
          />
        </div>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Payroll History & Active Runs</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {runsQuery.data.items.map((run) => (
            <Link
              key={run.id}
              href={tenantPath(organization.slug, `/payroll/runs/${run.id}`)}
              className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs hover:bg-surface-subtle"
            >
              <div>
                <p className="text-sm font-semibold text-foreground">{run.periodLabel}</p>
                <p className="text-muted-foreground">Pay date {formatDate(run.payDate)} · {run.employeeCount} employees</p>
              </div>
              <div className="flex items-center gap-4">
                <div className="text-right">
                  <p className="font-semibold tabular-nums">{formatCurrency(run.netTotal, run.currency)} net</p>
                  <p className="text-muted-foreground tabular-nums">{formatCurrency(run.grossTotal, run.currency)} gross</p>
                </div>
                <StatusBadge status={run.status} />
              </div>
            </Link>
          ))}
        </CardContent>
      </Card>
    </ModuleAccessGuard>
  );
}

export function PayrollRunsListView() {
  const { organization, membership } = useWorkspace();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [periodLabel, setPeriodLabel] = React.useState("January 2027");
  const [payDate, setPayDate] = React.useState("2027-01-31");

  const canCreate = hasPermission(membership, "payroll.run.create");
  const canAccess = useCanAccessModule("payroll", ["payroll.read"]);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "payroll", "runs"),
    queryFn: () => apiClient.get<{ items: PayrollRunRecord[] }>(`/api/v1/organizations/${organization.id}/payroll/runs`),
    enabled: canAccess,
  });

  const createRunMutation = useMutation({
    mutationFn: () =>
      apiClient.post<{ run: PayrollRunRecord }>(`/api/v1/organizations/${organization.id}/payroll/runs`, {
        periodLabel,
        payDate,
      }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "payroll", "runs") });
      setDrawerOpen(false);
      addToast({ title: "Draft payroll run created", variant: "success" });
      router.push(tenantPath(organization.slug, `/payroll/runs/${res.run.id}`));
    },
    onError: (err: Error) => {
      addToast({ title: "Could not create payroll run", description: err.message, variant: "danger" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="payroll" requiredPermissions={["payroll.read"]}>{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const columns: ColumnDef<PayrollRunRecord, unknown>[] = [
    { accessorKey: "periodLabel", header: "Payroll Period" },
    { accessorKey: "payDate", header: "Pay Date", cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.payDate)}</span> },
    { accessorKey: "employeeCount", header: "Employees", cell: ({ row }) => <span className="tabular-nums">{row.original.employeeCount}</span> },
    { accessorKey: "grossTotal", header: "Gross (Server)", cell: ({ row }) => <span className="tabular-nums">{formatCurrency(row.original.grossTotal, row.original.currency)}</span> },
    { accessorKey: "netTotal", header: "Net Pay (Server)", cell: ({ row }) => <span className="font-semibold tabular-nums">{formatCurrency(row.original.netTotal, row.original.currency)}</span> },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ];

  return (
    <ModuleAccessGuard moduleKey="payroll" requiredPermissions={["payroll.read"]}>
      <ModuleNavigation moduleKey="payroll" />
      <PageHeader
        title="Payroll Runs"
        description="Select a payroll period to review exceptions and approve disbursement."
        actions={
          canCreate ? (
            <Button size="sm" onClick={() => setDrawerOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Payroll Run
            </Button>
          ) : null
        }
      />
      <DataTable
        data={data.items}
        columns={columns}
        searchPlaceholder="Search payroll period..."
        onRowClick={(r) => router.push(tenantPath(organization.slug, `/payroll/runs/${r.id}`))}
      />
      <DrawerForm
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Prepare payroll run"
        description="Creates a draft payroll run with server-computed totals for active employees."
        footer={
          <>
            <Button variant="outline" onClick={() => setDrawerOpen(false)}>Cancel</Button>
            <Button disabled={!periodLabel.trim() || !payDate} loading={createRunMutation.isPending} onClick={() => createRunMutation.mutate()}>
              Create Draft Run
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="prPeriod">Period label</Label>
            <Input id="prPeriod" value={periodLabel} onChange={(e) => setPeriodLabel(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prPayDate">Pay date</Label>
            <Input id="prPayDate" type="date" value={payDate} onChange={(e) => setPayDate(e.target.value)} />
          </div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

export function PayrollRunDetailView() {
  const params = useParams<{ runId: string }>();
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [confirmApprove, setConfirmApprove] = React.useState(false);

  const canCreate = hasPermission(membership, "payroll.run.create");
  const canApprove = hasPermission(membership, "payroll.run.approve");
  const canAccess = useCanAccessModule("payroll", ["payroll.read"]);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "payroll", `run-${params.runId}`),
    queryFn: () => apiClient.get<{ run: PayrollRunRecord }>(`/api/v1/organizations/${organization.id}/payroll/runs/${params.runId}`),
    enabled: canAccess,
  });

  const updateRunMutation = useMutation({
    mutationFn: (status: "review" | "approved" | "paid") =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/payroll/runs/${params.runId}`, { status }),
    onSuccess: (_, status) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "payroll", `run-${params.runId}`) });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "payroll", "runs") });
      if (status === "paid") {
        queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "payroll", "payslips") });
      }
      setConfirmApprove(false);
      addToast({ title: `Payroll run marked ${status}`, variant: "success" });
    },
    onError: (err: Error) => {
      addToast({ title: "Could not update payroll run", description: err.message, variant: "danger" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="payroll" requiredPermissions={["payroll.read"]}>{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const run = data.run;
  const steps = ["Period Selected", "Employees Included", "Exceptions Verified", "Server Totals Reviewed", "Submitted", "Approved", "Processing", "Payslips Released"];
  const activeStepIdx =
    run.status === "draft" ? 2 : run.status === "review" ? 4 : run.status === "approved" ? 5 : run.status === "processing" ? 6 : 7;

  return (
    <ModuleAccessGuard moduleKey="payroll" requiredPermissions={["payroll.read"]}>
      <ModuleNavigation moduleKey="payroll" />
      <PageHeader
        title={`Payroll Run · ${run.periodLabel}`}
        description={`Pay date: ${formatDate(run.payDate)} · Authoritative totals calculated by backend`}
        breadcrumbs={[
          { label: "Payroll", href: tenantPath(organization.slug, "/payroll") },
          { label: "Runs", href: tenantPath(organization.slug, "/payroll/runs") },
          { label: run.periodLabel },
        ]}
        badge={<StatusBadge status={run.status} />}
        actions={
          (canCreate || canApprove) && run.status === "draft" ? (
            <Button size="sm" loading={updateRunMutation.isPending} onClick={() => updateRunMutation.mutate("review")}>
              Submit for Review
            </Button>
          ) : canApprove && run.status === "review" ? (
            <Button size="sm" onClick={() => setConfirmApprove(true)}>
              <ShieldCheck className="h-3.5 w-3.5" />
              Approve Payroll Run
            </Button>
          ) : canApprove && run.status === "approved" ? (
            <Button size="sm" loading={updateRunMutation.isPending} onClick={() => updateRunMutation.mutate("paid")}>
              Release Payslips & Mark Paid
            </Button>
          ) : null
        }
      />

      {/* 8-Step Flow Indicator */}
      <Card className="mb-6">
        <CardContent className="p-4">
          <div className="grid gap-2 sm:grid-cols-4 lg:grid-cols-8">
            {steps.map((label, idx) => (
              <div key={label} className="space-y-1">
                <div className={`h-1.5 rounded-full ${idx <= activeStepIdx ? "bg-primary" : "bg-border"}`} />
                <p className={`text-[10px] font-medium ${idx <= activeStepIdx ? "text-foreground" : "text-muted-foreground"}`}>
                  {idx + 1}. {label}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <StatCard label="Server Gross Total" value={formatCurrency(run.grossTotal, run.currency)} />
        <StatCard label="Server Deductions" value={formatCurrency(run.deductionsTotal, run.currency)} />
        <StatCard label="Server Net Total" value={formatCurrency(run.netTotal, run.currency)} />
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Included Employees & Exceptions ({run.exceptionsCount})</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {run.items.map((item) => (
            <div key={item.employeeId} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
              <div>
                <p className="font-semibold text-foreground">{item.employeeName} ({item.employeeCode})</p>
                <p className="text-muted-foreground">{item.department}</p>
                {item.exception && (
                  <Badge variant="warning" className="mt-1 text-[10px]">{item.exception}</Badge>
                )}
              </div>
              <div className="flex gap-6 text-right tabular-nums">
                <div>
                  <p className="text-muted-foreground">Gross</p>
                  <p className="font-medium">{formatCurrency(item.grossPay, run.currency)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Deductions</p>
                  <p className="font-medium">{formatCurrency(item.deductions, run.currency)}</p>
                </div>
                <div>
                  <p className="text-muted-foreground">Net Pay</p>
                  <p className="font-semibold text-primary">{formatCurrency(item.netPay, run.currency)}</p>
                </div>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <ConfirmDialog
        open={confirmApprove}
        onOpenChange={setConfirmApprove}
        title={`Approve ${run.periodLabel} payroll run?`}
        description={`Authorizes server-calculated net payout of ${formatCurrency(run.netTotal, run.currency)} across ${run.employeeCount} employees.`}
        confirmLabel="Approve Payroll"
        loading={updateRunMutation.isPending}
        onConfirm={() => updateRunMutation.mutate("approved")}
      />
    </ModuleAccessGuard>
  );
}

export function PayslipsView() {
  const { organization } = useWorkspace();
  const canAccess = useCanAccessModule("payroll");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "payroll", "payslips"),
    queryFn: () => apiClient.get<{ items: PayslipRecord[] }>(`/api/v1/organizations/${organization.id}/payroll/payslips`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="payroll">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="payroll">
      <ModuleNavigation moduleKey="payroll" />
      <PageHeader title="Released Payslips" description="Only released and finalized payslips are visible." />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.items.map((ps) => (
          <Card key={ps.id}>
            <CardContent className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-foreground">{ps.periodLabel}</span>
                <StatusBadge status={ps.status} />
              </div>
              <p className="text-muted-foreground">{ps.employeeName} · Paid {formatDate(ps.payDate)}</p>
              <div className="space-y-1 border-t border-border pt-2 tabular-nums">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Gross Pay</span>
                  <span>{formatCurrency(ps.grossPay, ps.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Tax Withheld</span>
                  <span>-{formatCurrency(ps.taxWithheld, ps.currency)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Benefits</span>
                  <span>-{formatCurrency(ps.benefitsDeduction, ps.currency)}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-1.5 font-semibold text-foreground">
                  <span>Net Pay</span>
                  <span>{formatCurrency(ps.netPay, ps.currency)}</span>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </ModuleAccessGuard>
  );
}

interface PayrollCatalogItem {
  id: string;
  name?: string;
  periodLabel?: string;
  grade?: string;
  status?: string;
  baseMonthly?: number;
  allowancesMonthly?: number;
  currency?: string;
  category?: string;
  calculationBasis?: string;
  netTotal?: number;
}

export function PayrollCatalogView({ kind }: { kind: "salary-structures" | "deductions" | "reports" }) {
  const { organization } = useWorkspace();
  const endpoint = kind === "reports" ? "runs" : kind;
  const canAccess = useCanAccessModule("payroll", ["payroll.read"]);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "payroll", kind),
    queryFn: () =>
      apiClient.get<{ items: PayrollCatalogItem[] }>(
        `/api/v1/organizations/${organization.id}/payroll/${endpoint}`
      ),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="payroll" requiredPermissions={["payroll.read"]}>{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="payroll" requiredPermissions={["payroll.read"]}>
      <ModuleNavigation moduleKey="payroll" />
      <PageHeader
        title={kind === "salary-structures" ? "Salary Structures" : kind === "deductions" ? "Deductions & Statutory Rules" : "Payroll Reports"}
        description="Server-governed compensation bands and deduction policies."
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.items.map((item) => (
          <Card key={item.id}>
            <CardContent className="p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-foreground">{item.name ?? item.periodLabel}</span>
                {item.grade && <Badge variant="primary">{item.grade}</Badge>}
                {item.status && <StatusBadge status={item.status} />}
              </div>
              {item.baseMonthly !== undefined && (
                <p className="tabular-nums text-muted-foreground">
                  Base: {formatCurrency(item.baseMonthly, item.currency)} · Allowances: {formatCurrency(item.allowancesMonthly ?? 0, item.currency)}
                </p>
              )}
              {item.calculationBasis && <p className="text-muted-foreground">{item.category} · {item.calculationBasis}</p>}
              {item.netTotal !== undefined && (
                <p className="tabular-nums font-medium text-foreground">
                  Net Disbursed: {formatCurrency(item.netTotal, item.currency)}
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </ModuleAccessGuard>
  );
}
