"use client";

import * as React from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Ban,
  CheckCircle2,
  ChevronRight,
  Clock,
  Columns3,
  PauseCircle,
  SearchX,
  Sparkles,
} from "lucide-react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Checkbox,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/overlays";
import { EmptyState } from "@/components/feedback";
import { cn } from "@/lib/utils";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export function PageHeader({
  title,
  description,
  breadcrumbs,
  badge,
  actions,
  className,
}: {
  title: string;
  description?: string;
  breadcrumbs?: BreadcrumbItem[];
  badge?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-6 flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="min-w-0 space-y-1">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
            {breadcrumbs.map((crumb, idx) => (
              <React.Fragment key={crumb.label + idx}>
                {idx > 0 && <ChevronRight className="h-3 w-3 shrink-0" aria-hidden="true" />}
                {crumb.href ? (
                  <Link href={crumb.href} className="hover:text-foreground">
                    {crumb.label}
                  </Link>
                ) : (
                  <span className="font-medium text-foreground">{crumb.label}</span>
                )}
              </React.Fragment>
            ))}
          </nav>
        )}
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="text-xl font-semibold tracking-tight text-foreground sm:text-2xl">{title}</h1>
          {badge}
        </div>
        {description && <p className="max-w-2xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
      <div>
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        {description && <p className="text-xs text-muted-foreground">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function StatCard({
  label,
  value,
  hint,
  trend,
  trendTone = "neutral",
  icon: Icon,
}: {
  label: string;
  value: string | number;
  hint?: string;
  trend?: string;
  trendTone?: "success" | "warning" | "danger" | "neutral";
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <Card className="transition-colors hover:border-border-strong">
      <CardContent className="p-4 sm:p-5">
        <div className="flex items-start justify-between gap-2">
          <span className="text-xs font-medium text-muted-foreground">{label}</span>
          {Icon && (
            <span className="flex h-7 w-7 items-center justify-center rounded-[var(--radius-sm)] bg-surface-muted text-muted-foreground">
              <Icon className="h-4 w-4" aria-hidden="true" />
            </span>
          )}
        </div>
        <div className="mt-2 flex items-baseline justify-between gap-2">
          <span className="text-2xl font-semibold tracking-tight text-foreground tabular-nums">{value}</span>
          {trend && (
            <Badge
              variant={
                trendTone === "success"
                  ? "success"
                  : trendTone === "warning"
                    ? "warning"
                    : trendTone === "danger"
                      ? "danger"
                      : "neutral"
              }
            >
              {trend}
            </Badge>
          )}
        </div>
        {hint && <p className="mt-1.5 text-xs text-muted-foreground">{hint}</p>}
      </CardContent>
    </Card>
  );
}

const STATUS_MAP: Record<
  string,
  { variant: "success" | "warning" | "danger" | "info" | "accent" | "neutral" | "primary"; icon: React.ComponentType<{ className?: string }>; label?: string }
> = {
  active: { variant: "success", icon: CheckCircle2, label: "Active" },
  published: { variant: "success", icon: CheckCircle2, label: "Published" },
  paid: { variant: "success", icon: CheckCircle2, label: "Paid" },
  approved: { variant: "success", icon: CheckCircle2, label: "Approved" },
  completed: { variant: "success", icon: CheckCircle2, label: "Completed" },
  issued: { variant: "info", icon: CheckCircle2, label: "Issued" },
  verified: { variant: "success", icon: CheckCircle2, label: "Verified" },
  released: { variant: "success", icon: CheckCircle2, label: "Released" },
  checked_in: { variant: "success", icon: CheckCircle2, label: "Checked In" },
  confirmed: { variant: "success", icon: CheckCircle2, label: "Confirmed" },
  accepted: { variant: "success", icon: CheckCircle2, label: "Accepted" },
  won: { variant: "success", icon: CheckCircle2, label: "Won" },
  hired: { variant: "success", icon: CheckCircle2, label: "Hired" },
  posted: { variant: "success", icon: CheckCircle2, label: "Posted" },
  present: { variant: "success", icon: CheckCircle2, label: "Present" },
  remote: { variant: "info", icon: CheckCircle2, label: "Remote" },
  trialing: { variant: "accent", icon: Sparkles, label: "Trialing" },
  pending: { variant: "warning", icon: Clock, label: "Pending" },
  pending_approval: { variant: "warning", icon: Clock, label: "Pending Approval" },
  pending_signature: { variant: "warning", icon: Clock, label: "Pending Signature" },
  awaiting_approval: { variant: "warning", icon: Clock, label: "Awaiting Approval" },
  in_progress: { variant: "info", icon: Clock, label: "In Progress" },
  in_review: { variant: "accent", icon: Clock, label: "In Review" },
  review: { variant: "accent", icon: Clock, label: "In Review" },
  processing: { variant: "info", icon: Clock, label: "Processing" },
  open: { variant: "info", icon: Clock, label: "Open" },
  expected: { variant: "info", icon: Clock, label: "Expected" },
  scheduled: { variant: "info", icon: Clock, label: "Scheduled" },
  on_leave: { variant: "warning", icon: PauseCircle, label: "On Leave" },
  probation: { variant: "info", icon: Clock, label: "Probation" },
  past_due: { variant: "warning", icon: AlertTriangle, label: "Past Due" },
  overdue: { variant: "danger", icon: AlertTriangle, label: "Overdue" },
  late: { variant: "warning", icon: AlertTriangle, label: "Late" },
  missing_punch: { variant: "warning", icon: AlertTriangle, label: "Missing Punch" },
  blocked: { variant: "danger", icon: AlertTriangle, label: "Blocked" },
  maintenance: { variant: "warning", icon: AlertTriangle, label: "Maintenance" },
  suspended: { variant: "danger", icon: Ban, label: "Suspended" },
  failed: { variant: "danger", icon: Ban, label: "Failed" },
  rejected: { variant: "danger", icon: Ban, label: "Rejected" },
  declined: { variant: "danger", icon: Ban, label: "Declined" },
  expired: { variant: "danger", icon: Ban, label: "Expired" },
  revoked: { variant: "danger", icon: Ban, label: "Revoked" },
  cancelled: { variant: "neutral", icon: Ban, label: "Cancelled" },
  deactivated: { variant: "neutral", icon: Ban, label: "Deactivated" },
  checked_out: { variant: "neutral", icon: CheckCircle2, label: "Checked Out" },
  draft: { variant: "neutral", icon: PauseCircle, label: "Draft" },
  todo: { variant: "neutral", icon: Clock, label: "To Do" },
  available: { variant: "success", icon: CheckCircle2, label: "Available" },
  assigned: { variant: "primary", icon: CheckCircle2, label: "Assigned" },
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const key = status.toLowerCase();
  const cfg = STATUS_MAP[key] ?? {
    variant: "neutral" as const,
    icon: Clock,
  };
  const Icon = cfg.icon;
  const text = label ?? cfg.label ?? status.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

  return (
    <Badge variant={cfg.variant}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{text}</span>
    </Badge>
  );
}

export function AvatarGroup({ names }: { names: string[] }) {
  const visible = names.slice(0, 3);
  const overflow = names.length - visible.length;
  return (
    <div className="flex items-center -space-x-1.5">
      {visible.map((n) => {
        const initials = n
          .split(/\s+/)
          .slice(0, 2)
          .map((p) => p[0]?.toUpperCase() ?? "")
          .join("");
        return (
          <span
            key={n}
            title={n}
            className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-surface bg-primary-soft text-[10px] font-semibold text-primary"
          >
            {initials}
          </span>
        );
      })}
      {overflow > 0 && (
        <span className="inline-flex h-6 w-6 items-center justify-center rounded-full border border-surface bg-surface-muted text-[10px] font-medium text-muted-foreground">
          +{overflow}
        </span>
      )}
    </div>
  );
}

export function AuditTimeline({
  events,
}: {
  events: { id: string; actor: string; summary: string; timestamp: string; correlationId?: string }[];
}) {
  if (events.length === 0) {
    return <p className="text-xs text-muted-foreground">No activity recorded yet.</p>;
  }
  return (
    <ol className="relative space-y-4 border-l border-border pl-4">
      {events.map((ev) => (
        <li key={ev.id} className="relative">
          <span
            className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-surface bg-primary"
            aria-hidden="true"
          />
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-xs font-medium text-foreground">
              <span className="font-semibold">{ev.actor}</span> · {ev.summary}
            </p>
            <time className="text-[11px] text-muted-foreground tabular-nums">{ev.timestamp}</time>
          </div>
          {ev.correlationId && (
            <p className="mt-0.5 font-mono text-[11px] text-muted-foreground">Ref: {ev.correlationId}</p>
          )}
        </li>
      ))}
    </ol>
  );
}

export function ChartCard({
  title,
  description,
  actions,
  children,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-start justify-between gap-2">
        <div>
          <CardTitle>{title}</CardTitle>
          {description && <CardDescription>{description}</CardDescription>}
        </div>
        {actions}
      </CardHeader>
      <CardContent>
        <div className="h-[260px] w-full">{children}</div>
      </CardContent>
    </Card>
  );
}

export function DetailPanel({
  title,
  items,
}: {
  title: string;
  items: { label: string; value: React.ReactNode }[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <dl className="divide-y divide-border text-sm">
          {items.map((item) => (
            <div key={item.label} className="flex items-start justify-between gap-4 py-2.5 first:pt-0 last:pb-0">
              <dt className="text-xs text-muted-foreground">{item.label}</dt>
              <dd className="text-right text-xs font-medium text-foreground">{item.value}</dd>
            </div>
          ))}
        </dl>
      </CardContent>
    </Card>
  );
}

interface DataTableProps<TData> {
  data: TData[];
  columns: ColumnDef<TData, unknown>[];
  searchPlaceholder?: string;
  toolbarExtra?: React.ReactNode;
  enableRowSelection?: boolean;
  bulkActions?: (selectedRows: TData[], clearSelection: () => void) => React.ReactNode;
  emptyTitle?: string;
  emptyDescription?: string;
  emptyAction?: React.ReactNode;
  mobileCard?: (row: TData) => React.ReactNode;
  onRowClick?: (row: TData) => void;
}

export function DataTable<TData>({
  data,
  columns,
  searchPlaceholder = "Search records...",
  toolbarExtra,
  enableRowSelection = false,
  bulkActions,
  emptyTitle = "No records found",
  emptyDescription = "There are no items to display yet.",
  emptyAction,
  mobileCard,
  onRowClick,
}: DataTableProps<TData>) {
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [globalFilter, setGlobalFilter] = React.useState("");
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>({});
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});

  const finalColumns = React.useMemo<ColumnDef<TData, unknown>[]>(() => {
    if (!enableRowSelection) return columns;
    const selectCol: ColumnDef<TData, unknown> = {
      id: "_select",
      header: ({ table }) => (
        <Checkbox
          checked={table.getIsAllPageRowsSelected()}
          onCheckedChange={(v) => table.toggleAllPageRowsSelected(Boolean(v))}
          aria-label="Select all rows"
        />
      ),
      cell: ({ row }) => (
        <div onClick={(e) => e.stopPropagation()}>
          <Checkbox
            checked={row.getIsSelected()}
            onCheckedChange={(v) => row.toggleSelected(Boolean(v))}
            aria-label="Select row"
          />
        </div>
      ),
      enableSorting: false,
      enableHiding: false,
    };
    return [selectCol, ...columns];
  }, [columns, enableRowSelection]);

  const table = useReactTable({
    data,
    columns: finalColumns,
    state: { sorting, globalFilter, columnVisibility, rowSelection },
    onSortingChange: setSorting,
    onGlobalFilterChange: setGlobalFilter,
    onColumnVisibilityChange: setColumnVisibility,
    onRowSelectionChange: setRowSelection,
    enableRowSelection,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
    initialState: { pagination: { pageSize: 10 } },
  });

  const selectedItems = table.getSelectedRowModel().rows.map((r) => r.original);
  const filteredRows = table.getRowModel().rows;

  return (
    <div className="space-y-3">
      {/* TableToolbar */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="w-full sm:max-w-xs">
            <Input
              value={globalFilter ?? ""}
              onChange={(e) => setGlobalFilter(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
            />
          </div>
          {toolbarExtra}
        </div>
        <div className="flex items-center gap-2">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="sm">
                <Columns3 className="h-3.5 w-3.5" />
                Columns
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {table
                .getAllColumns()
                .filter((c) => c.getCanHide())
                .map((column) => (
                  <DropdownMenuItem
                    key={column.id}
                    onSelect={(e) => {
                      e.preventDefault();
                      column.toggleVisibility(!column.getIsVisible());
                    }}
                  >
                    <Checkbox checked={column.getIsVisible()} aria-hidden="true" />
                    <span className="capitalize">{column.id.replace(/_/g, " ")}</span>
                  </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {/* Bulk actions bar */}
      {enableRowSelection && selectedItems.length > 0 && bulkActions && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-[var(--radius-md)] border border-primary/25 bg-primary-soft px-4 py-2 text-xs">
          <span className="font-medium text-primary tabular-nums">
            {selectedItems.length} record{selectedItems.length === 1 ? "" : "s"} selected
          </span>
          <div className="flex flex-wrap items-center gap-2">
            {bulkActions(selectedItems, () => setRowSelection({}))}
          </div>
        </div>
      )}

      {/* Empty states */}
      {data.length === 0 ? (
        <EmptyState title={emptyTitle} description={emptyDescription} action={emptyAction} />
      ) : filteredRows.length === 0 ? (
        <EmptyState
          icon={SearchX}
          title="No matching results"
          description="Try clearing or adjusting your search query or active filters."
          action={
            <Button variant="outline" size="sm" onClick={() => setGlobalFilter("")}>
              Clear search
            </Button>
          }
        />
      ) : (
        <>
          {/* Mobile card presentation for narrow screens */}
          {mobileCard && (
            <div className="grid gap-2.5 md:hidden">
              {filteredRows.map((row) => (
                <div
                  key={row.id}
                  onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                  className={cn(
                    "rounded-[var(--radius-md)] border border-border bg-surface p-3.5 shadow-xs",
                    onRowClick && "cursor-pointer hover:border-border-strong"
                  )}
                >
                  {mobileCard(row.original)}
                </div>
              ))}
            </div>
          )}

          {/* Desktop table */}
          <div className={cn("overflow-hidden rounded-[var(--radius-md)] border border-border bg-surface", mobileCard && "hidden md:block")}>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-border bg-surface-subtle">
                  {table.getHeaderGroups().map((hg) => (
                    <tr key={hg.id}>
                      {hg.headers.map((header) => {
                        const sorted = header.column.getIsSorted();
                        return (
                          <th
                            key={header.id}
                            className="px-4 py-2.5 text-xs font-semibold text-muted-foreground whitespace-nowrap"
                          >
                            {header.isPlaceholder ? null : header.column.getCanSort() ? (
                              <button
                                type="button"
                                onClick={header.column.getToggleSortingHandler()}
                                className="inline-flex items-center gap-1 hover:text-foreground cursor-pointer"
                              >
                                {flexRender(header.column.columnDef.header, header.getContext())}
                                {sorted === "asc" ? (
                                  <ArrowUp className="h-3 w-3" />
                                ) : sorted === "desc" ? (
                                  <ArrowDown className="h-3 w-3" />
                                ) : (
                                  <ArrowUpDown className="h-3 w-3 opacity-40" />
                                )}
                              </button>
                            ) : (
                              flexRender(header.column.columnDef.header, header.getContext())
                            )}
                          </th>
                        );
                      })}
                    </tr>
                  ))}
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredRows.map((row) => (
                    <tr
                      key={row.id}
                      onClick={onRowClick ? () => onRowClick(row.original) : undefined}
                      className={cn(
                        "transition-colors hover:bg-surface-subtle",
                        row.getIsSelected() && "bg-primary-soft/40",
                        onRowClick && "cursor-pointer"
                      )}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-4 py-3 text-xs text-foreground align-middle">
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination */}
          {table.getPageCount() > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-muted-foreground">
              <span className="tabular-nums">
                Page {table.getState().pagination.pageIndex + 1} of {table.getPageCount()} ({table.getFilteredRowModel().rows.length} total)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => table.previousPage()}
                  disabled={!table.getCanPreviousPage()}
                >
                  Previous
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => table.nextPage()}
                  disabled={!table.getCanNextPage()}
                >
                  Next
                </Button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
