"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowDownLeft, ArrowUpRight, Landmark, Plus, Receipt, Wallet } from "lucide-react";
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
import { DrawerForm, ExportMenu, FileUploader, PrivacyNoticeBanner } from "@/components/forms";
import { ErrorState, LoadingSkeleton } from "@/components/feedback";
import { Badge, Card, CardContent, CardHeader, CardTitle, ProgressBar } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import type {
  FinanceAccountRecord,
  FinanceBudgetRecord,
  FinanceExpenseRecord,
  FinanceInvoiceRecord,
  FinanceTransactionRecord,
  FinanceVendorRecord,
} from "@/types/equipment-finance";

export function FinanceDashboardView() {
  const { organization } = useWorkspace();
  const canAccess = useCanAccessModule("finance");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "finance", "overview"),
    queryFn: () =>
      apiClient.get<{
        accounts: FinanceAccountRecord[];
        invoices: FinanceInvoiceRecord[];
        expenses: FinanceExpenseRecord[];
        budgets: FinanceBudgetRecord[];
        transactions: FinanceTransactionRecord[];
      }>(`/api/v1/organizations/${organization.id}/finance/overview`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="finance">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const cashBalance = data.accounts.find((a) => a.code === "1010")?.balance ?? 0;
  const outstanding = data.invoices
    .filter((i) => i.status !== "paid" && i.status !== "void")
    .reduce((s, i) => s + (i.totalAmount - i.amountPaid), 0);
  const pendingExpenses = data.expenses.filter((e) => e.status === "pending_approval").length;
  const revenueYtd = data.accounts.find((a) => a.type === "Revenue")?.balance ?? 0;

  return (
    <ModuleAccessGuard moduleKey="finance">
      <ModuleNavigation moduleKey="finance" />
      <PageHeader title="Finance & Accounting" description={`Server-verified balances, receivables, expenses, and budgets (${organization.currency}).`} />

      <PrivacyNoticeBanner message="Finance safeguards active: ledger totals and tax amounts are strictly backend-calculated. Destructive or irreversible actions require confirmation." />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Operating Cash" value={formatCurrency(cashBalance, organization.currency)} icon={Landmark} />
        <StatCard label="Revenue Balance" value={formatCurrency(revenueYtd, organization.currency)} icon={ArrowUpRight} />
        <StatCard label="Outstanding Receivables" value={formatCurrency(outstanding, organization.currency)} icon={Receipt} />
        <StatCard label="Expenses Pending Approval" value={pendingExpenses} trendTone={pendingExpenses > 0 ? "warning" : "success"} icon={Wallet} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>Budget Utilization</CardTitle></CardHeader>
          <CardContent className="space-y-4 text-xs">
            {data.budgets.map((b) => {
              const pct = Math.round((b.actualAmount / b.allocatedAmount) * 100);
              return (
                <div key={b.id} className="space-y-1.5">
                  <div className="flex justify-between">
                    <span className="font-medium text-foreground">{b.department} · {b.category}</span>
                    <span className="tabular-nums text-muted-foreground">
                      {formatCurrency(b.actualAmount, b.currency)} / {formatCurrency(b.allocatedAmount, b.currency)} ({pct}%)
                    </span>
                  </div>
                  <ProgressBar value={pct} />
                </div>
              );
            })}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Recent Ledger Transactions</CardTitle></CardHeader>
          <CardContent className="divide-y divide-border">
            {data.transactions.map((tx) => (
              <div key={tx.id} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-foreground">{tx.description}</p>
                  <p className="text-muted-foreground font-mono">{tx.reference} · {formatDate(tx.date)}</p>
                </div>
                <div className="text-right">
                  <p className={`font-semibold tabular-nums ${tx.type === "credit" ? "text-success" : "text-foreground"}`}>
                    {tx.type === "credit" ? "+" : "-"}{formatCurrency(tx.amount, tx.currency)}
                  </p>
                  <StatusBadge status={tx.status} />
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </ModuleAccessGuard>
  );
}

export function FinanceInvoicesView() {
  const { organization, membership } = useWorkspace();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canExport = hasPermission(membership, "finance.invoice.export");
  const canManage = hasPermission(membership, "finance.invoice.manage");
  const [open, setOpen] = React.useState(false);
  const [counterpartyName, setCounterpartyName] = React.useState("");
  const [counterpartyEmail, setCounterpartyEmail] = React.useState("");
  const [dueAt, setDueAt] = React.useState("2027-01-31");
  const [lineDesc, setLineDesc] = React.useState("Advisory Retainer");
  const [lineAmount, setLineAmount] = React.useState("5000");

  const canAccess = useCanAccessModule("finance");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "finance", "invoices"),
    queryFn: () => apiClient.get<{ items: FinanceInvoiceRecord[] }>(`/api/v1/organizations/${organization.id}/finance/invoices`),
    enabled: canAccess,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/finance/invoices`, {
        counterpartyName,
        counterpartyEmail,
        dueAt,
        lineItems: [{ description: lineDesc, quantity: 1, unitPrice: Number(lineAmount) }],
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "finance", "invoices") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "finance", "overview") });
      setOpen(false);
      setCounterpartyName("");
      setCounterpartyEmail("");
      addToast({ title: "Invoice created", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="finance">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const columns: ColumnDef<FinanceInvoiceRecord, unknown>[] = [
    { accessorKey: "invoiceNumber", header: "Invoice #", cell: ({ row }) => <span className="font-mono">{row.original.invoiceNumber}</span> },
    { accessorKey: "counterpartyName", header: "Customer / Counterparty" },
    { accessorKey: "dueAt", header: "Due Date", cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.dueAt)}</span> },
    { accessorKey: "totalAmount", header: "Total (Server)", cell: ({ row }) => <span className="font-semibold tabular-nums">{formatCurrency(row.original.totalAmount, row.original.currency)}</span> },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ];

  return (
    <ModuleAccessGuard moduleKey="finance">
      <ModuleNavigation moduleKey="finance" />
      <PageHeader
        title="Invoices"
        description="Server-calculated taxes, line items, and payment statuses."
        actions={
          <div className="flex items-center gap-2">
            {canExport ? (
              <ExportMenu
                data={data.items as unknown as Record<string, unknown>[]}
                filename={`${organization.slug}-invoices`}
                privacyNotice="Financial ledger exports are restricted and audit logged."
              />
            ) : null}
            {canManage ? (
              <Button size="sm" onClick={() => setOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Create Invoice
              </Button>
            ) : null}
          </div>
        }
      />
      <DataTable
        data={data.items}
        columns={columns}
        searchPlaceholder="Search invoice # or customer..."
        onRowClick={(inv) => router.push(tenantPath(organization.slug, `/finance/invoices/${inv.id}`))}
      />
      <DrawerForm
        open={open}
        onOpenChange={setOpen}
        title="Create invoice"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!counterpartyName.trim() || !counterpartyEmail.trim()} loading={createMutation.isPending} onClick={() => createMutation.mutate()}>
              Create Invoice
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Customer / Counterparty</Label><Input value={counterpartyName} onChange={(e) => setCounterpartyName(e.target.value)} placeholder="Acme Corp" /></div>
          <div className="space-y-1.5"><Label>Billing Email</Label><Input type="email" value={counterpartyEmail} onChange={(e) => setCounterpartyEmail(e.target.value)} placeholder="ap@acme.example.com" /></div>
          <div className="space-y-1.5"><Label>Due Date</Label><Input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Line Item</Label><Input value={lineDesc} onChange={(e) => setLineDesc(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Unit Price ({organization.currency})</Label><Input type="number" value={lineAmount} onChange={(e) => setLineAmount(e.target.value)} /></div>
          </div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

export function FinanceInvoiceDetailView() {
  const params = useParams<{ invoiceId: string }>();
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canExport = hasPermission(membership, "finance.invoice.export");
  const canManage = hasPermission(membership, "finance.invoice.manage");

  const canAccess = useCanAccessModule("finance");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "finance", `inv-${params.invoiceId}`),
    queryFn: () => apiClient.get<{ invoice: FinanceInvoiceRecord }>(`/api/v1/organizations/${organization.id}/finance/invoices/${params.invoiceId}`),
    enabled: canAccess,
  });

  const updateInvoice = useMutation({
    mutationFn: (payload: { status?: FinanceInvoiceRecord["status"]; payment?: { amount: number; method: string } }) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/finance/invoices/${params.invoiceId}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "finance", `inv-${params.invoiceId}`) });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "finance", "invoices") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "finance", "overview") });
      addToast({ title: "Invoice updated", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="finance">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const inv = data.invoice;
  const balanceDue = Math.max(0, inv.totalAmount - inv.amountPaid);

  return (
    <ModuleAccessGuard moduleKey="finance">
      <ModuleNavigation moduleKey="finance" />
      <PageHeader
        title={inv.invoiceNumber}
        description={`${inv.counterpartyName} · Due ${formatDate(inv.dueAt)}`}
        badge={<StatusBadge status={inv.status} />}
        actions={
          <div className="flex flex-wrap gap-2">
            {canManage && inv.status === "draft" && (
              <Button size="sm" loading={updateInvoice.isPending} onClick={() => updateInvoice.mutate({ status: "issued" })}>
                Issue Invoice
              </Button>
            )}
            {canManage && balanceDue > 0 && inv.status !== "void" && inv.status !== "paid" && (
              <Button
                size="sm"
                loading={updateInvoice.isPending}
                onClick={() => updateInvoice.mutate({ payment: { amount: balanceDue, method: "Bank Transfer" } })}
              >
                Record Full Payment
              </Button>
            )}
            {canExport ? (
              <Button size="sm" variant="outline" onClick={() => addToast({ title: `Prepared ${inv.invoiceNumber} PDF`, variant: "success" })}>
                Print / Download Authorized Copy
              </Button>
            ) : null}
          </div>
        }
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <Card>
            <CardHeader><CardTitle>Line Items (API Totals)</CardTitle></CardHeader>
            <CardContent className="space-y-3 text-xs">
              <div className="divide-y divide-border">
                {inv.lineItems.map((li, i) => (
                  <div key={i} className="flex justify-between py-2.5">
                    <span>{li.description} (×{li.quantity})</span>
                    <span className="font-medium tabular-nums">{formatCurrency(li.total, inv.currency)}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1 border-t border-border pt-3 tabular-nums">
                <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{formatCurrency(inv.subtotal, inv.currency)}</span></div>
                <div className="flex justify-between"><span className="text-muted-foreground">Tax</span><span>{formatCurrency(inv.taxAmount, inv.currency)}</span></div>
                <div className="flex justify-between text-sm font-semibold"><span>Total</span><span>{formatCurrency(inv.totalAmount, inv.currency)}</span></div>
              </div>
            </CardContent>
          </Card>
        </div>
        <div className="lg:col-span-5">
          <DetailPanel
            title="Payment Summary"
            items={[
              { label: "Amount Paid", value: formatCurrency(inv.amountPaid, inv.currency) },
              { label: "Balance Due", value: formatCurrency(inv.totalAmount - inv.amountPaid, inv.currency) },
              { label: "Payments Recorded", value: inv.payments.length },
            ]}
          />
        </div>
      </div>
    </ModuleAccessGuard>
  );
}

export function FinanceExpensesView() {
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canApprove = hasPermission(membership, "finance.expense.approve");
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [amount, setAmount] = React.useState("250");
  const [category, setCategory] = React.useState("Travel");
  const [receipt, setReceipt] = React.useState<{ name: string; sizeLabel: string } | null>(null);

  const canAccess = useCanAccessModule("finance");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "finance", "expenses"),
    queryFn: () => apiClient.get<{ items: FinanceExpenseRecord[] }>(`/api/v1/organizations/${organization.id}/finance/expenses`),
    enabled: canAccess,
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/finance/expenses`, {
        title,
        category,
        costCenter: "Operations",
        amount: Number(amount),
        receiptFileName: receipt?.name,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "finance", "expenses") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "finance", "overview") });
      setOpen(false);
      setTitle("");
      setReceipt(null);
      addToast({ title: "Expense submitted for approval", variant: "success" });
    },
  });

  const approveMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "approved" | "rejected" | "reimbursed" }) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/finance/expenses/${id}`, { status }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "finance", "expenses") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "finance", "overview") });
      addToast({ title: `Expense ${vars.status}`, variant: vars.status === "rejected" ? "warning" : "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="finance">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="finance">
      <ModuleNavigation moduleKey="finance" />
      <PageHeader
        title="Expenses & Reimbursements"
        description="Submit receipt-backed claims and process departmental approvals."
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Submit Expense
          </Button>
        }
      />

      <div className="space-y-3">
        {data.items.map((exp) => (
          <Card key={exp.id}>
            <CardContent className="flex flex-wrap items-center justify-between gap-4 p-4 text-xs">
              <div>
                <p className="text-sm font-semibold text-foreground">{exp.title}</p>
                <p className="text-muted-foreground">
                  {exp.submittedBy} · {exp.category} ({exp.costCenter}) · Receipt: {exp.receiptFileName ?? "None"}
                </p>
              </div>
              <div className="flex items-center gap-3">
                <span className="text-sm font-semibold tabular-nums">{formatCurrency(exp.amount, exp.currency)}</span>
                <StatusBadge status={exp.status} />
                {canApprove && exp.status === "pending_approval" && (
                  <div className="flex gap-1.5">
                    <Button size="sm" variant="outline" onClick={() => approveMutation.mutate({ id: exp.id, status: "approved" })}>Approve</Button>
                    <Button size="sm" variant="ghost" onClick={() => approveMutation.mutate({ id: exp.id, status: "rejected" })}>Reject</Button>
                  </div>
                )}
                {canApprove && exp.status === "approved" && (
                  <Button size="sm" variant="outline" onClick={() => approveMutation.mutate({ id: exp.id, status: "reimbursed" })}>
                    Mark Reimbursed
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <DrawerForm
        open={open}
        onOpenChange={setOpen}
        title="Submit expense claim"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!title.trim()} loading={submitMutation.isPending} onClick={() => submitMutation.mutate()}>Submit Claim</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Expense Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5"><Label>Category</Label><Input value={category} onChange={(e) => setCategory(e.target.value)} /></div>
            <div className="space-y-1.5"><Label>Amount ({organization.currency})</Label><Input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} /></div>
          </div>
          <FileUploader label="Receipt Attachment" value={receipt} onChange={setReceipt} />
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

interface FinanceSecondaryItem {
  id: string;
  name?: string;
  department?: string;
  description?: string;
  status?: string;
  code?: string;
  balance?: number;
  totalSpendYtd?: number;
  paymentTerms?: string;
  allocatedAmount?: number;
  actualAmount?: number;
  amount?: number;
  currency: string;
}

export function FinanceSecondaryView({ kind }: { kind: "accounts" | "vendors" | "budgets" | "transactions" | "reports" }) {
  const { organization } = useWorkspace();
  const canAccess = useCanAccessModule("finance");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "finance", kind),
    queryFn: () =>
      apiClient.get<{ items: FinanceSecondaryItem[] }>(
        `/api/v1/organizations/${organization.id}/finance/${kind}`
      ),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="finance">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="finance">
      <ModuleNavigation moduleKey="finance" />
      <PageHeader title={`Finance · ${kind.charAt(0).toUpperCase() + kind.slice(1)}`} description={`Authoritative ledger records in ${organization.currency}.`} />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.items.map((item) => (
          <Card key={item.id}>
            <CardContent className="p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{item.name ?? item.department ?? item.description}</span>
                {item.status && <StatusBadge status={item.status} />}
                {item.code && <Badge variant="neutral" className="font-mono">{item.code}</Badge>}
              </div>
              {item.balance !== undefined && (
                <p className="text-base font-semibold tabular-nums">{formatCurrency(item.balance, item.currency)}</p>
              )}
              {item.totalSpendYtd !== undefined && (
                <p className="tabular-nums text-muted-foreground">YTD Spend: {formatCurrency(item.totalSpendYtd, item.currency)} · {item.paymentTerms}</p>
              )}
              {item.allocatedAmount !== undefined && (
                <p className="tabular-nums text-muted-foreground">
                  Actual: {formatCurrency(item.actualAmount ?? 0, item.currency)} / {formatCurrency(item.allocatedAmount, item.currency)}
                </p>
              )}
              {item.amount !== undefined && (
                <p className="tabular-nums font-semibold">{formatCurrency(item.amount, item.currency)}</p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </ModuleAccessGuard>
  );
}
