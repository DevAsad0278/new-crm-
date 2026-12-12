"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, CheckCircle2, Laptop, Lock, Plus, Wrench } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { hasPermission, maskCurrency } from "@/lib/permissions";
import { formatCurrency, formatDate } from "@/lib/formatting";
import { useUiStore } from "@/lib/store/ui-store";
import { tenantPath } from "@/lib/utils";
import { useWorkspace } from "@/components/shell/workspace-context";
import { ModuleAccessGuard, useCanAccessModule } from "@/components/access";
import { ModuleNavigation } from "@/components/shell";
import { DataTable, DetailPanel, PageHeader, StatCard, StatusBadge } from "@/components/data-display";
import { ConfirmDialog, ErrorState, LoadingSkeleton } from "@/components/feedback";
import { DrawerForm } from "@/components/forms";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectNative } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import type { AssetRecord, MaintenanceRecord } from "@/types/equipment-finance";

interface AssignmentHistoryRecord {
  id: string;
  assetId: string;
  assetTag?: string;
  assetName?: string;
  assigneeName: string;
  handoverConfirmed: boolean;
  assignedAt: string;
  returnDueAt?: string;
  returnedAt?: string;
  returnCondition?: string;
  status: string;
}

export function EquipmentDashboardView() {
  const { organization } = useWorkspace();
  const canAccess = useCanAccessModule("equipment");
  const assetsQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "equipment", "assets"),
    queryFn: () => apiClient.get<{ items: AssetRecord[] }>(`/api/v1/organizations/${organization.id}/equipment/assets`),
    enabled: canAccess,
  });
  const maintQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "equipment", "maintenance"),
    queryFn: () => apiClient.get<{ items: MaintenanceRecord[] }>(`/api/v1/organizations/${organization.id}/equipment/maintenance`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="equipment">{null}</ModuleAccessGuard>;
  if (assetsQuery.isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (assetsQuery.error || !assetsQuery.data) return <ErrorState error={assetsQuery.error} onRetry={() => assetsQuery.refetch()} />;

  const assets = assetsQuery.data.items;
  const maint = maintQuery.data?.items ?? [];

  return (
    <ModuleAccessGuard moduleKey="equipment">
      <ModuleNavigation moduleKey="equipment" />
      <PageHeader title="Equipment & Asset Inventory" description="Track hardware lifecycle, employee handovers, returns, and warranty dates." />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Assets" value={assets.length} icon={Laptop} />
        <StatCard label="Assigned Assets" value={assets.filter((a) => a.status === "assigned").length} icon={CheckCircle2} />
        <StatCard label="Available in Vault" value={assets.filter((a) => a.status === "available").length} icon={Laptop} />
        <StatCard label="Under Maintenance" value={assets.filter((a) => a.status === "maintenance").length} trend={`${maint.length} active tickets`} trendTone="warning" icon={Wrench} />
      </div>

      <Card>
        <CardHeader><CardTitle>Asset Status Snapshot</CardTitle></CardHeader>
        <CardContent className="divide-y divide-border">
          {assets.map((a) => (
            <div key={a.id} className="flex items-center justify-between py-2.5 text-xs">
              <div>
                <p className="font-semibold text-foreground">{a.name} ({a.assetTag})</p>
                <p className="text-muted-foreground">{a.category} · {a.assigneeName ? `Assigned to ${a.assigneeName}` : a.location}</p>
              </div>
              <StatusBadge status={a.status} />
            </div>
          ))}
        </CardContent>
      </Card>
    </ModuleAccessGuard>
  );
}

export function EquipmentAssetsView() {
  const { organization, membership } = useWorkspace();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canManage = hasPermission(membership, "equipment.asset.manage");
  const canFinancials = hasPermission(membership, "equipment.asset.financials");
  const [open, setOpen] = React.useState(false);
  const [assetTag, setAssetTag] = React.useState("");
  const [name, setName] = React.useState("");
  const [category, setCategory] = React.useState<AssetRecord["category"]>("Laptop");
  const [location, setLocation] = React.useState("San Francisco");

  const canAccess = useCanAccessModule("equipment");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "equipment", "assets"),
    queryFn: () => apiClient.get<{ items: AssetRecord[] }>(`/api/v1/organizations/${organization.id}/equipment/assets`),
    enabled: canAccess,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/equipment/assets`, { assetTag, name, category, location }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "equipment", "assets") });
      setOpen(false);
      setAssetTag("");
      setName("");
      addToast({ title: "Asset registered", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="equipment">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const columns: ColumnDef<AssetRecord, unknown>[] = [
    { accessorKey: "assetTag", header: "Asset Tag", cell: ({ row }) => <span className="font-mono">{row.original.assetTag}</span> },
    { accessorKey: "name", header: "Asset Name" },
    { accessorKey: "category", header: "Category" },
    { accessorKey: "assigneeName", header: "Assignee", cell: ({ row }) => row.original.assigneeName ?? "Unassigned" },
    {
      id: "value",
      header: "Purchase Value",
      cell: ({ row }) =>
        canFinancials ? (
          <span className="tabular-nums">{formatCurrency(row.original.purchaseValue, row.original.currency)}</span>
        ) : (
          <span className="inline-flex items-center gap-1 text-muted-foreground"><Lock className="h-3 w-3" /> {maskCurrency()}</span>
        ),
    },
    { accessorKey: "warrantyEndDate", header: "Warranty End", cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.warrantyEndDate)}</span> },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ];

  return (
    <ModuleAccessGuard moduleKey="equipment">
      <ModuleNavigation moduleKey="equipment" />
      <PageHeader
        title="Asset Directory"
        description="Searchable hardware inventory with warranty and handover tracking."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Register Asset
            </Button>
          ) : null
        }
      />
      <DataTable
        data={data.items}
        columns={columns}
        searchPlaceholder="Search asset tag, name, or assignee..."
        onRowClick={(a) => router.push(tenantPath(organization.slug, `/equipment/assets/${a.id}`))}
      />
      <DrawerForm
        open={open}
        onOpenChange={setOpen}
        title="Register equipment asset"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!assetTag.trim() || !name.trim()} loading={createMutation.isPending} onClick={() => createMutation.mutate()}>Register</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Asset Tag</Label><Input value={assetTag} onChange={(e) => setAssetTag(e.target.value)} placeholder="VX-MBP-072" /></div>
          <div className="space-y-1.5"><Label>Model / Name</Label><Input value={name} onChange={(e) => setName(e.target.value)} placeholder="MacBook Pro 14 M4" /></div>
          <div className="space-y-1.5">
            <Label>Category</Label>
            <SelectNative value={category} onChange={(e) => setCategory(e.target.value as AssetRecord["category"])}>
              <option value="Laptop">Laptop</option>
              <option value="Monitor">Monitor</option>
              <option value="Audio/Video">Audio/Video</option>
              <option value="Mobile Device">Mobile Device</option>
              <option value="Network">Network</option>
            </SelectNative>
          </div>
          <div className="space-y-1.5"><Label>Location</Label><Input value={location} onChange={(e) => setLocation(e.target.value)} /></div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

export function EquipmentAssetDetailView() {
  const params = useParams<{ assetId: string }>();
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canManage = hasPermission(membership, "equipment.asset.manage");
  const [retireOpen, setRetireOpen] = React.useState(false);
  const [assignOpen, setAssignOpen] = React.useState(false);
  const [assigneeName, setAssigneeName] = React.useState("");
  const [maintOpen, setMaintOpen] = React.useState(false);
  const [issue, setIssue] = React.useState("");
  const [vendor, setVendor] = React.useState("");
  const [scheduledDate, setScheduledDate] = React.useState("2026-12-20");

  const canAccess = useCanAccessModule("equipment");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "equipment", `asset-${params.assetId}`),
    queryFn: () =>
      apiClient.get<{ asset: AssetRecord; maintenance: MaintenanceRecord[]; assignments?: AssignmentHistoryRecord[] }>(
        `/api/v1/organizations/${organization.id}/equipment/assets/${params.assetId}`
      ),
    enabled: canAccess,
  });

  const mutateAsset = useMutation({
    mutationFn: (payload: { status: AssetRecord["status"]; assigneeName?: string; handoverConfirmed?: boolean; retiredReason?: string }) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/equipment/assets/${params.assetId}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "equipment", `asset-${params.assetId}`) });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "equipment", "assets") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "equipment", "assignments") });
      setRetireOpen(false);
      setAssignOpen(false);
      setAssigneeName("");
      addToast({ title: "Asset status updated", variant: "success" });
    },
  });

  const maintMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/equipment/maintenance`, {
        assetId: params.assetId,
        issue,
        vendor,
        scheduledDate,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "equipment", `asset-${params.assetId}`) });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "equipment", "maintenance") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "equipment", "assets") });
      setMaintOpen(false);
      setIssue("");
      setVendor("");
      addToast({ title: "Maintenance scheduled", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="equipment">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const { asset, maintenance, assignments = [] } = data;

  return (
    <ModuleAccessGuard moduleKey="equipment">
      <ModuleNavigation moduleKey="equipment" />
      <PageHeader
        title={asset.name}
        description={`${asset.assetTag} · Serial: ${asset.serialNumber}`}
        badge={<StatusBadge status={asset.status} />}
        actions={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              {asset.status === "available" && (
                <Button size="sm" onClick={() => setAssignOpen(true)}>
                  Assign & Confirm Handover
                </Button>
              )}
              {asset.status === "assigned" && (
                <Button size="sm" variant="outline" onClick={() => mutateAsset.mutate({ status: "available", assigneeName: "" })}>
                  Confirm Return Condition
                </Button>
              )}
              {asset.status !== "retired" && (
                <Button size="sm" variant="outline" onClick={() => setMaintOpen(true)}>
                  Schedule Maintenance
                </Button>
              )}
              {asset.status !== "retired" && (
                <Button size="sm" variant="ghost" onClick={() => setRetireOpen(true)}>
                  Retire Asset
                </Button>
              )}
            </div>
          ) : null
        }
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="assignments">Assignments ({assignments.length})</TabsTrigger>
          <TabsTrigger value="maintenance">Maintenance ({maintenance.length})</TabsTrigger>
          <TabsTrigger value="warranty">Warranty</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">
          <DetailPanel
            title="Hardware Metadata"
            items={[
              { label: "Asset Tag", value: <span className="font-mono">{asset.assetTag}</span> },
              { label: "Category", value: asset.category },
              { label: "Location", value: asset.location },
              { label: "Current Assignee", value: asset.assigneeName ?? "In Vault" },
              { label: "Handover Confirmed", value: asset.handoverConfirmed ? "Yes" : "Pending" },
            ]}
          />
        </TabsContent>
        <TabsContent value="assignments">
          <Card>
            <CardContent className="divide-y divide-border p-5 text-xs">
              {assignments.length === 0 ? (
                <p className="text-muted-foreground">No assignment history for this asset.</p>
              ) : (
                assignments.map((asg) => (
                  <div key={asg.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold">{asg.assigneeName}</p>
                      <p className="text-muted-foreground">
                        Assigned {formatDate(asg.assignedAt)}
                        {asg.returnedAt ? ` · Returned ${formatDate(asg.returnedAt)}` : ""}
                      </p>
                    </div>
                    <StatusBadge status={asg.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="maintenance">
          <Card>
            <CardContent className="divide-y divide-border p-5 text-xs">
              {maintenance.length === 0 ? (
                <p className="text-muted-foreground">No maintenance records for this asset.</p>
              ) : (
                maintenance.map((m) => (
                  <div key={m.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold">{m.issue}</p>
                      <p className="text-muted-foreground">{m.vendor} · Scheduled {formatDate(m.scheduledDate)}</p>
                    </div>
                    <StatusBadge status={m.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="warranty">
          <DetailPanel
            title="Warranty Coverage"
            items={[
              { label: "Purchase Date", value: formatDate(asset.purchaseDate) },
              { label: "Warranty End", value: formatDate(asset.warrantyEndDate) },
            ]}
          />
        </TabsContent>
      </Tabs>

      <ConfirmDialog
        open={retireOpen}
        onOpenChange={setRetireOpen}
        title={`Retire ${asset.assetTag}?`}
        description="Marks this hardware as disposed/retired and records the justification in audit history."
        confirmLabel="Retire Asset"
        destructive
        requireReason
        onConfirm={(reason) => mutateAsset.mutate({ status: "retired", assigneeName: "", retiredReason: reason })}
      />

      <DrawerForm
        open={assignOpen}
        onOpenChange={setAssignOpen}
        title={`Assign ${asset.assetTag}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
            <Button
              disabled={!assigneeName.trim()}
              loading={mutateAsset.isPending}
              onClick={() => mutateAsset.mutate({ status: "assigned", assigneeName: assigneeName.trim(), handoverConfirmed: true })}
            >
              Assign & Confirm
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Assignee Name</Label>
            <Input value={assigneeName} onChange={(e) => setAssigneeName(e.target.value)} placeholder="Lina Ahmed" />
          </div>
        </div>
      </DrawerForm>

      <DrawerForm
        open={maintOpen}
        onOpenChange={setMaintOpen}
        title={`Schedule maintenance for ${asset.assetTag}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setMaintOpen(false)}>Cancel</Button>
            <Button disabled={!issue.trim() || !vendor.trim()} loading={maintMutation.isPending} onClick={() => maintMutation.mutate()}>
              Schedule
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Issue / Service</Label><Input value={issue} onChange={(e) => setIssue(e.target.value)} placeholder="Battery replacement" /></div>
          <div className="space-y-1.5"><Label>Vendor</Label><Input value={vendor} onChange={(e) => setVendor(e.target.value)} placeholder="AppleCare" /></div>
          <div className="space-y-1.5"><Label>Scheduled Date</Label><Input type="date" value={scheduledDate} onChange={(e) => setScheduledDate(e.target.value)} /></div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

interface EquipmentSecondaryItem {
  id: string;
  name?: string;
  assetName?: string;
  assetTag?: string;
  status?: string;
  issue?: string;
  description?: string;
  assigneeName?: string;
  location?: string;
}

export function EquipmentSecondaryView({ kind }: { kind: "assignments" | "returns" | "maintenance" | "categories" | "reports" }) {
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canManage = hasPermission(membership, "equipment.asset.manage");
  const canAccess = useCanAccessModule("equipment");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "equipment", kind),
    queryFn: () =>
      apiClient.get<{ items: EquipmentSecondaryItem[] }>(
        `/api/v1/organizations/${organization.id}/equipment/${kind}`
      ),
    enabled: canAccess,
  });

  const completeMaint = useMutation({
    mutationFn: (id: string) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/equipment/maintenance/${id}`, { status: "completed" }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "equipment", "maintenance") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "equipment", "assets") });
      addToast({ title: "Maintenance completed", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="equipment">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="equipment">
      <ModuleNavigation moduleKey="equipment" />
      <PageHeader title={`Equipment · ${kind.charAt(0).toUpperCase() + kind.slice(1)}`} description="Lifecycle tracking and maintenance history." />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.items.map((item) => (
          <Card key={item.id}>
            <CardContent className="p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">{item.name ?? item.assetName}</span>
                {item.status && <StatusBadge status={item.status} />}
              </div>
              {item.assetTag && <p className="font-mono text-muted-foreground">{item.assetTag}</p>}
              <p className="text-muted-foreground">
                {item.issue ?? item.description ?? (item.assigneeName ? `Assigned: ${item.assigneeName}` : item.location)}
              </p>
              {kind === "maintenance" && canManage && item.status !== "completed" && (
                <Button size="sm" variant="outline" loading={completeMaint.isPending} onClick={() => completeMaint.mutate(item.id)}>
                  Mark Completed
                </Button>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </ModuleAccessGuard>
  );
}
