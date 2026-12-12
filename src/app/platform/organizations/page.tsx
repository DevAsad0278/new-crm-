"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { formatDate } from "@/lib/formatting";
import { useUiStore } from "@/lib/store/ui-store";
import { DataTable, PageHeader, StatusBadge } from "@/components/data-display";
import { ConfirmDialog, ErrorState, LoadingSkeleton } from "@/components/feedback";
import { Badge } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { SelectNative } from "@/components/ui/input";
import type { ModuleKey, OrganizationSummary } from "@/types/core";

type PlatformOrgRow = OrganizationSummary & {
  subscriptionStatus: string;
  activeModules: ModuleKey[];
};

export default function PlatformOrganizationsPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [confirmTarget, setConfirmTarget] = React.useState<PlatformOrgRow | null>(null);

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.platform.organizations({ statusFilter }),
    queryFn: () => apiClient.get<{ items: PlatformOrgRow[] }>("/api/v1/platform/organizations"),
  });

  const statusMutation = useMutation({
    mutationFn: ({ orgId, status, reason }: { orgId: string; status: "active" | "suspended"; reason?: string }) =>
      apiClient.patch(`/api/v1/platform/organizations/${orgId}/status`, { status, reason }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ["platform"] });
      addToast({
        title: `Organization ${vars.status === "suspended" ? "suspended" : "reactivated"}`,
        description: "Audit log entry recorded.",
        variant: vars.status === "suspended" ? "warning" : "success",
      });
      setConfirmTarget(null);
    },
  });

  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState onRetry={() => refetch()} />;

  const filtered =
    statusFilter === "all" ? data.items : data.items.filter((o) => o.status === statusFilter);

  const columns: ColumnDef<PlatformOrgRow, unknown>[] = [
    {
      accessorKey: "name",
      header: "Organization",
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-foreground">{row.original.name}</p>
          <p className="font-mono text-[11px] text-muted-foreground">{row.original.slug}</p>
        </div>
      ),
    },
    {
      accessorKey: "industry",
      header: "Industry & Country",
      cell: ({ row }) => (
        <span>
          {row.original.industry} · {row.original.country}
        </span>
      ),
    },
    {
      accessorKey: "ownerName",
      header: "Owner",
      cell: ({ row }) => (
        <div>
          <p className="font-medium">{row.original.ownerName}</p>
          <p className="text-[11px] text-muted-foreground">{row.original.ownerEmail}</p>
        </div>
      ),
    },
    {
      accessorKey: "subscriptionStatus",
      header: "Status",
      cell: ({ row }) => <StatusBadge status={row.original.status === "suspended" ? "suspended" : row.original.subscriptionStatus} />,
    },
    {
      id: "modules",
      header: "Modules",
      cell: ({ row }) => (
        <div className="flex flex-wrap gap-1">
          {row.original.activeModules.map((m) => (
            <Badge key={m} variant="neutral" className="text-[10px] uppercase">
              {m.replace("_", " ")}
            </Badge>
          ))}
        </div>
      ),
    },
    {
      accessorKey: "createdAt",
      header: "Created",
      cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.createdAt)}</span>,
    },
    {
      id: "actions",
      header: "Actions",
      cell: ({ row }) => (
        <div className="flex items-center gap-1.5" onClick={(e) => e.stopPropagation()}>
          <Button
            variant="outline"
            size="sm"
            onClick={() => router.push(`/platform/organizations/${row.original.id}`)}
          >
            Inspect
          </Button>
          <Button
            variant={row.original.status === "suspended" ? "subtle" : "ghost"}
            size="sm"
            onClick={() => setConfirmTarget(row.original)}
          >
            {row.original.status === "suspended" ? "Reactivate" : "Suspend"}
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organizations Directory"
        description="Inspect tenant workspaces, subscription status, and audited support controls."
      />

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Search organization, slug, or owner..."
        onRowClick={(row) => router.push(`/platform/organizations/${row.id}`)}
        toolbarExtra={
          <SelectNative
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-40"
            aria-label="Filter by organization status"
          >
            <option value="all">All statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
          </SelectNative>
        }
      />

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onOpenChange={(open) => !open && setConfirmTarget(null)}
        title={
          confirmTarget?.status === "suspended"
            ? `Reactivate ${confirmTarget?.name}?`
            : `Suspend ${confirmTarget?.name}?`
        }
        description={
          confirmTarget?.status === "suspended"
            ? "Restores tenant workspace access for all active members."
            : "Suspending blocks workspace access while preserving tenant data and billing history."
        }
        confirmLabel={confirmTarget?.status === "suspended" ? "Reactivate Tenant" : "Suspend Tenant"}
        destructive={confirmTarget?.status !== "suspended"}
        requireReason
        loading={statusMutation.isPending}
        onConfirm={(reason) => {
          if (!confirmTarget) return;
          statusMutation.mutate({
            orgId: confirmTarget.id,
            status: confirmTarget.status === "suspended" ? "active" : "suspended",
            reason,
          });
        }}
      />
    </div>
  );
}
