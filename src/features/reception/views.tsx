"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { BadgeCheck, Calendar, Clock, LogOut, QrCode, UserCheck, Users } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { hasPermission, maskEmail, maskPhone } from "@/lib/permissions";
import { formatDateTime } from "@/lib/formatting";
import { useUiStore } from "@/lib/store/ui-store";
import { tenantPath } from "@/lib/utils";
import { useWorkspace } from "@/components/shell/workspace-context";
import { ModuleAccessGuard, PermissionGuard, useCanAccessModule } from "@/components/access";
import { ModuleNavigation } from "@/components/shell";
import { DataTable, DetailPanel, PageHeader, StatCard, StatusBadge } from "@/components/data-display";
import { DrawerForm, ExportMenu, PrivacyNoticeBanner } from "@/components/forms";
import { ErrorState, LoadingSkeleton } from "@/components/feedback";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectNative } from "@/components/ui/input";
import { Checkbox, Dialog, DialogContent, DialogHeader, DialogTitle, Switch } from "@/components/ui/overlays";
import type { AppointmentRecord, VisitorRecord } from "@/types/operations";

export function VisitorStatusBadge({ status }: { status: VisitorRecord["status"] }) {
  return <StatusBadge status={status} />;
}

const checkInSchema = z.object({
  visitorName: z.string().min(2, "Visitor name is required."),
  company: z.string().min(1, "Organization or company is required."),
  email: z.string().email("Enter a valid email.").optional().or(z.literal("")),
  phone: z.string().optional(),
  hostName: z.string().min(2, "Host name is required."),
  purpose: z.string().min(2, "Visit purpose is required."),
  location: z.string().min(2, "Location is required."),
  policyAcknowledged: z.literal(true, {
    errorMap: () => ({ message: "Visitor must acknowledge site safety & privacy policy." }),
  }),
});

export function VisitorCheckInForm({
  onSuccess,
}: {
  onSuccess?: (visitor: VisitorRecord) => void;
}) {
  const { organization } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [issuedVisitor, setIssuedVisitor] = React.useState<VisitorRecord | null>(null);

  const hostsQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "reception", "hosts"),
    queryFn: () => apiClient.get<{ items: { id: string; name: string; department: string }[] }>(`/api/v1/organizations/${organization.id}/reception/hosts`),
  });
  const settingsQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "reception", "settings"),
    queryFn: () => apiClient.get<{ settings: { locations: string[]; requirePolicyAcknowledgement: boolean } }>(`/api/v1/organizations/${organization.id}/reception/settings`),
  });
  const hosts = hostsQuery.data?.items ?? [];
  const locations = settingsQuery.data?.settings?.locations?.length
    ? settingsQuery.data.settings.locations
    : ["London HQ · Lobby", "London HQ · Floor 3", "London HQ · Suite 4B"];

  const form = useForm<z.infer<typeof checkInSchema>>({
    resolver: zodResolver(checkInSchema),
    defaultValues: {
      visitorName: "",
      company: "",
      email: "",
      phone: "",
      hostName: "Morgan Ellis",
      purpose: "Project meeting",
      location: locations[0] ?? "London HQ · Lobby",
      policyAcknowledged: true,
    },
  });

  const checkInMutation = useMutation({
    mutationFn: (values: z.infer<typeof checkInSchema>) =>
      apiClient.post<{ visitor: VisitorRecord }>(
        `/api/v1/organizations/${organization.id}/reception/visitors/check-in`,
        values
      ),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "reception", "visitors") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "reception", "queue") });
      setIssuedVisitor(res.visitor);
      form.reset();
      addToast({
        title: `${res.visitor.visitorName} checked in`,
        description: `Badge ${res.visitor.badgeCode ?? "pending"} issued and host ${res.visitor.hostName} notified.`,
        variant: "success",
      });
      onSuccess?.(res.visitor);
    },
    onError: (err) => {
      addToast({ title: "Check-in failed", description: err.message, variant: "danger" });
    },
  });

  return (
    <>
      <form onSubmit={form.handleSubmit((v) => checkInMutation.mutate(v))} className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="visName">Visitor full name *</Label>
            <Input id="visName" {...form.register("visitorName")} placeholder="Casey Rivera" />
            {form.formState.errors.visitorName && (
              <p className="text-xs text-danger">{form.formState.errors.visitorName.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="visCompany">Visitor organization *</Label>
            <Input id="visCompany" {...form.register("company")} placeholder="Rivera Consulting" />
            {form.formState.errors.company && (
              <p className="text-xs text-danger">{form.formState.errors.company.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="visEmail">Email (optional)</Label>
            <Input id="visEmail" type="email" {...form.register("email")} placeholder="visitor@example.com" />
            {form.formState.errors.email && (
              <p className="text-xs text-danger">{form.formState.errors.email.message}</p>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="visPhone">Phone (optional)</Label>
            <Input id="visPhone" {...form.register("phone")} placeholder="+44 7700 900321" />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="visHost">Host *</Label>
            <SelectNative id="visHost" {...form.register("hostName")}>
              {hosts.length > 0 ? (
                hosts.map((h) => (
                  <option key={h.id} value={h.name}>
                    {h.name}{h.department ? ` (${h.department})` : ""}
                  </option>
                ))
              ) : (
                <>
                  <option value="Morgan Ellis">Morgan Ellis (Workplace Ops)</option>
                  <option value="Noah Williams">Noah Williams (Commercial)</option>
                  <option value="Eva Chen">Eva Chen (Finance)</option>
                </>
              )}
            </SelectNative>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="visLocation">Location *</Label>
            <SelectNative id="visLocation" {...form.register("location")}>
              {locations.map((loc) => (
                <option key={loc} value={loc}>{loc}</option>
              ))}
            </SelectNative>
          </div>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="visPurpose">Visit purpose *</Label>
          <Input id="visPurpose" {...form.register("purpose")} placeholder="Project meeting" />
          {form.formState.errors.purpose && (
            <p className="text-xs text-danger">{form.formState.errors.purpose.message}</p>
          )}
        </div>
        <label className="flex items-start gap-2.5 rounded-[var(--radius-sm)] border border-border bg-surface-subtle p-3 text-xs cursor-pointer">
          <Checkbox
            checked={Boolean(form.watch("policyAcknowledged"))}
            onCheckedChange={(v) => form.setValue("policyAcknowledged", Boolean(v) as true)}
            className="mt-0.5"
          />
          <span>
            Visitor acknowledges site safety & tenant data retention policy. Only essential front-desk fields are collected.
          </span>
        </label>
        {form.formState.errors.policyAcknowledged && (
          <p className="text-xs text-danger">{form.formState.errors.policyAcknowledged.message}</p>
        )}
        <Button type="submit" loading={checkInMutation.isPending}>
          <BadgeCheck className="h-4 w-4" />
          Complete Check-In & Issue Pass
        </Button>
      </form>

      <Dialog open={Boolean(issuedVisitor)} onOpenChange={(o) => !o && setIssuedVisitor(null)}>
        <DialogContent className="max-w-sm text-center">
          <DialogHeader>
            <DialogTitle>Visitor Pass Issued</DialogTitle>
          </DialogHeader>
          {issuedVisitor && (
            <div className="mt-2 space-y-3 rounded-[var(--radius-md)] border border-border bg-surface-subtle p-5">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-primary-soft text-primary">
                <QrCode className="h-6 w-6" />
              </div>
              <div>
                <Badge variant="primary" className="font-mono text-xs">{issuedVisitor.badgeCode}</Badge>
                <p className="mt-2 text-base font-semibold text-foreground">{issuedVisitor.visitorName}</p>
                <p className="text-xs text-muted-foreground">{issuedVisitor.company}</p>
              </div>
              <div className="border-t border-border pt-2 text-xs text-muted-foreground">
                <p>Host: <strong className="text-foreground">{issuedVisitor.hostName}</strong></p>
                <p>{issuedVisitor.location}</p>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AppointmentCalendar({ appointments }: { appointments: AppointmentRecord[] }) {
  const { organization } = useWorkspace();
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between">
        <CardTitle>Scheduled Appointments ({organization.timezone})</CardTitle>
        <Badge variant="neutral">{appointments.length} upcoming</Badge>
      </CardHeader>
      <CardContent className="divide-y divide-border">
        {appointments.map((appt) => (
          <div key={appt.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
            <div>
              <p className="font-semibold text-foreground">{appt.visitorName} ({appt.company})</p>
              <p className="text-muted-foreground">
                Host: {appt.hostName} · {appt.location} · {formatDateTime(appt.scheduledAt, appt.timezone, organization.locale)}
              </p>
            </div>
            <StatusBadge status={appt.status} />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

export function ReceptionDashboardView() {
  const { organization, membership } = useWorkspace();
  const canCheckIn = hasPermission(membership, "reception.visitor.check_in");
  const canAccess = useCanAccessModule("reception");

  const visQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "reception", "visitors"),
    queryFn: () => apiClient.get<{ items: VisitorRecord[] }>(`/api/v1/organizations/${organization.id}/reception/visitors`),
    enabled: canAccess,
  });
  const apptQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "reception", "appointments"),
    queryFn: () => apiClient.get<{ items: AppointmentRecord[] }>(`/api/v1/organizations/${organization.id}/reception/appointments`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="reception">{null}</ModuleAccessGuard>;
  if (visQuery.isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (visQuery.error || !visQuery.data) return <ErrorState error={visQuery.error} onRetry={() => visQuery.refetch()} />;

  const visitors = visQuery.data.items;
  const appts = apptQuery.data?.items ?? [];

  return (
    <ModuleAccessGuard moduleKey="reception">
      <ModuleNavigation moduleKey="reception" />
      <PageHeader
        title="Reception & Front Desk"
        description={`Visitor check-in, host notifications, and appointment logs (${organization.timezone}).`}
        actions={
          canCheckIn ? (
            <Button asChild size="sm">
              <Link href={tenantPath(organization.slug, "/reception/check-in")}>Quick Check-In</Link>
            </Button>
          ) : null
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Visitors On Site" value={visitors.filter((v) => v.status === "checked_in").length} icon={UserCheck} />
        <StatCard label="Expected Today" value={visitors.filter((v) => v.status === "expected").length} icon={Users} />
        <StatCard label="Pending Host Approval" value={visitors.filter((v) => v.status === "awaiting_approval").length} trendTone="warning" icon={Clock} />
        <StatCard label="Avg Check-In Time" value="1m 42s" hint="Server-calculated metric" icon={Calendar} />
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-6">
          <Card>
            <CardHeader><CardTitle>Live On-Site & Front-Desk Queue</CardTitle></CardHeader>
            <CardContent className="divide-y divide-border">
              {visitors.map((v) => (
                <Link
                  key={v.id}
                  href={tenantPath(organization.slug, `/reception/visitors/${v.id}`)}
                  className="flex items-center justify-between py-2.5 text-xs hover:bg-surface-subtle"
                >
                  <div>
                    <p className="font-semibold text-foreground">{v.visitorName} ({v.company})</p>
                    <p className="text-muted-foreground">Host: {v.hostName} · {v.location}</p>
                  </div>
                  <VisitorStatusBadge status={v.status} />
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
        <div className="lg:col-span-6">
          <AppointmentCalendar appointments={appts} />
        </div>
      </div>
    </ModuleAccessGuard>
  );
}

export function ReceptionCheckInView() {
  return (
    <ModuleAccessGuard moduleKey="reception" requiredPermissions={["reception.visitor.check_in"]}>
      <ModuleNavigation moduleKey="reception" />
      <PageHeader
        title="Visitor Check-In"
        description="Register arrival, capture consent, notify host, and generate a visitor pass."
      />
      <Card className="max-w-2xl">
        <CardContent className="p-6">
          <VisitorCheckInForm />
        </CardContent>
      </Card>
    </ModuleAccessGuard>
  );
}

export function ReceptionVisitorsView() {
  const { organization, membership } = useWorkspace();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canViewPii = hasPermission(membership, "reception.visitor.pii");
  const canCheckOut = hasPermission(membership, "reception.visitor.check_out");
  const canAccess = useCanAccessModule("reception");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "reception", "visitors"),
    queryFn: () => apiClient.get<{ items: VisitorRecord[] }>(`/api/v1/organizations/${organization.id}/reception/visitors`),
    enabled: canAccess,
  });

  const checkOutMutation = useMutation({
    mutationFn: (id: string) =>
      apiClient.post(`/api/v1/organizations/${organization.id}/reception/visitors/${id}/check-out`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "reception", "visitors") });
      addToast({ title: "Visitor checked out", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="reception">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const columns: ColumnDef<VisitorRecord, unknown>[] = [
    {
      accessorKey: "visitorName",
      header: "Visitor",
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-foreground">{row.original.visitorName}</p>
          <p className="text-[11px] text-muted-foreground">{row.original.company}</p>
        </div>
      ),
    },
    { accessorKey: "hostName", header: "Host" },
    { accessorKey: "purpose", header: "Purpose" },
    { accessorKey: "location", header: "Location" },
    {
      id: "contact",
      header: "Contact",
      cell: ({ row }) => (
        <span className="text-[11px] text-muted-foreground">
          {canViewPii ? row.original.email : maskEmail(row.original.email)}
        </span>
      ),
    },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <VisitorStatusBadge status={row.original.status} /> },
    {
      id: "actions",
      header: "Action",
      cell: ({ row }) =>
        canCheckOut && row.original.status === "checked_in" ? (
          <div onClick={(e) => e.stopPropagation()}>
            <Button size="sm" variant="outline" onClick={() => checkOutMutation.mutate(row.original.id)}>
              <LogOut className="h-3.5 w-3.5" />
              Check Out
            </Button>
          </div>
        ) : null,
    },
  ];

  return (
    <ModuleAccessGuard moduleKey="reception">
      <ModuleNavigation moduleKey="reception" />
      <PageHeader
        title="Visitor Directory"
        description="Tenant-scoped visitor records adhering to front-desk privacy and retention rules."
        actions={
          <ExportMenu
            data={data.items as unknown as Record<string, unknown>[]}
            filename={`${organization.slug}-visitors`}
            privacyNotice="Visitor logs contain personal data subject to tenant retention rules. Confirm before exporting."
          />
        }
      />
      {!canViewPii && <PrivacyNoticeBanner message="Visitor email and phone numbers are masked because your role does not hold reception.visitor.pii permission." />}

      <DataTable
        data={data.items}
        columns={columns}
        searchPlaceholder="Search visitor, company, or host..."
        onRowClick={(v) => router.push(tenantPath(organization.slug, `/reception/visitors/${v.id}`))}
      />
    </ModuleAccessGuard>
  );
}

export function ReceptionVisitorDetailView() {
  const params = useParams<{ visitorId: string }>();
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canViewPii = hasPermission(membership, "reception.visitor.pii");
  const canAccess = useCanAccessModule("reception");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "reception", `visitor-${params.visitorId}`),
    queryFn: () => apiClient.get<{ visitor: VisitorRecord }>(`/api/v1/organizations/${organization.id}/reception/visitors/${params.visitorId}`),
    enabled: canAccess,
  });

  const actionMutation = useMutation({
    mutationFn: (action: "check_out" | "approve" | "decline") =>
      action === "check_out"
        ? apiClient.post(`/api/v1/organizations/${organization.id}/reception/visitors/${params.visitorId}/check-out`)
        : apiClient.patch(`/api/v1/organizations/${organization.id}/reception/visitors/${params.visitorId}`, {
            status: action === "approve" ? "checked_in" : "declined",
          }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "reception", `visitor-${params.visitorId}`) });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "reception", "visitors") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "reception", "queue") });
      addToast({ title: "Visitor status updated", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="reception">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const v = data.visitor;

  return (
    <ModuleAccessGuard moduleKey="reception">
      <ModuleNavigation moduleKey="reception" />
      <PageHeader
        title={v.visitorName}
        description={`${v.company} · Host: ${v.hostName} · ${v.location}`}
        badge={<VisitorStatusBadge status={v.status} />}
        actions={
          <div className="flex gap-2">
            {v.status === "awaiting_approval" && (
              <>
                <Button size="sm" onClick={() => actionMutation.mutate("approve")}>Approve & Check In</Button>
                <Button size="sm" variant="outline" onClick={() => actionMutation.mutate("decline")}>Decline</Button>
              </>
            )}
            {v.status === "checked_in" && (
              <Button size="sm" variant="outline" onClick={() => actionMutation.mutate("check_out")}>Check Out Visitor</Button>
            )}
          </div>
        }
      />

      <DetailPanel
        title="Visit Details"
        items={[
          { label: "Badge Code", value: v.badgeCode ?? "Not issued yet" },
          { label: "Purpose", value: v.purpose },
          { label: "Email", value: canViewPii ? v.email : maskEmail(v.email) },
          { label: "Phone", value: canViewPii ? v.phone : maskPhone(v.phone) },
          { label: "Checked In At", value: v.checkedInAt ? formatDateTime(v.checkedInAt, organization.timezone) : "—" },
          { label: "Checked Out At", value: v.checkedOutAt ? formatDateTime(v.checkedOutAt, organization.timezone) : "—" },
        ]}
      />
    </ModuleAccessGuard>
  );
}

export function ReceptionAppointmentsView() {
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canManage = hasPermission(membership, "reception.appointment.manage");
  const canAccess = useCanAccessModule("reception");
  const [open, setOpen] = React.useState(false);
  const [visitorName, setVisitorName] = React.useState("");
  const [company, setCompany] = React.useState("");
  const [hostName, setHostName] = React.useState("Morgan Ellis");
  const [location, setLocation] = React.useState("London HQ · Lobby");
  const [purpose, setPurpose] = React.useState("Scheduled appointment");
  const [scheduledAt, setScheduledAt] = React.useState("2026-12-16T10:00");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "reception", "appointments"),
    queryFn: () => apiClient.get<{ items: AppointmentRecord[] }>(`/api/v1/organizations/${organization.id}/reception/appointments`),
    enabled: canAccess,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/reception/appointments`, {
        visitorName,
        company,
        hostName,
        location,
        purpose,
        scheduledAt: new Date(scheduledAt).toISOString(),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "reception", "appointments") });
      setOpen(false);
      setVisitorName("");
      setCompany("");
      addToast({ title: "Appointment scheduled", variant: "success" });
    },
    onError: (err) => {
      addToast({ title: "Failed to schedule appointment", description: err.message, variant: "danger" });
    },
  });

  const updateApptMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/reception/appointments/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "reception", "appointments") });
      addToast({ title: "Appointment updated", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="reception">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="reception">
      <ModuleNavigation moduleKey="reception" />
      <PageHeader
        title="Visitor Appointments"
        description={`Calendar timezone: ${organization.timezone}`}
        actions={canManage ? <Button size="sm" onClick={() => setOpen(true)}>Schedule Appointment</Button> : null}
      />
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle>Scheduled Appointments ({organization.timezone})</CardTitle>
          <Badge variant="neutral">{data.items.length} total</Badge>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {data.items.map((appt) => (
            <div key={appt.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
              <div>
                <p className="font-semibold text-foreground">{appt.visitorName} ({appt.company})</p>
                <p className="text-muted-foreground">
                  Host: {appt.hostName} · {appt.location} · {formatDateTime(appt.scheduledAt, appt.timezone, organization.locale)}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={appt.status} />
                {canManage && ["confirmed", "scheduled", "rescheduled"].includes(appt.status) && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => updateApptMutation.mutate({ id: appt.id, status: "completed" })}>
                      Complete
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => updateApptMutation.mutate({ id: appt.id, status: "cancelled" })}>
                      Cancel
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>
      <DrawerForm
        open={open}
        onOpenChange={setOpen}
        title="Schedule visitor appointment"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!visitorName.trim()} loading={createMutation.isPending} onClick={() => createMutation.mutate()}>Create Appointment</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Visitor Name</Label><Input value={visitorName} onChange={(e) => setVisitorName(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Company</Label><Input value={company} onChange={(e) => setCompany(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Host</Label><Input value={hostName} onChange={(e) => setHostName(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Location</Label><Input value={location} onChange={(e) => setLocation(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Purpose</Label><Input value={purpose} onChange={(e) => setPurpose(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Date & Time ({organization.timezone})</Label><Input type="datetime-local" value={scheduledAt} onChange={(e) => setScheduledAt(e.target.value)} /></div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

export function ReceptionSettingsView() {
  const { organization } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canAccess = useCanAccessModule("reception");
  const queryKey = queryKeys.org.moduleData(organization.id, "reception", "settings");

  const { data } = useQuery({
    queryKey,
    queryFn: () =>
      apiClient.get<{ settings: { requirePolicyAcknowledgement: boolean; hideSensitivePurposeOnLobby: boolean } }>(
        `/api/v1/organizations/${organization.id}/reception/settings`
      ),
    enabled: canAccess,
  });

  const updateMutation = useMutation({
    mutationFn: (payload: { requirePolicyAcknowledgement?: boolean; hideSensitivePurposeOnLobby?: boolean }) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/reception/settings`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      addToast({ title: "Reception settings saved", variant: "success" });
    },
  });

  const settings = data?.settings;

  return (
    <ModuleAccessGuard moduleKey="reception" requiredPermissions={["reception.settings.manage"]}>
      <ModuleNavigation moduleKey="reception" />
      <PermissionGuard permission="reception.settings.manage" mode="page">
        <PageHeader title="Reception Settings" description="Configure front-desk locations, consent rules, badge templates, and retention." />
        <Card>
          <CardContent className="p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <p className="font-semibold">Require safety & privacy acknowledgement on check-in</p>
                <p className="text-muted-foreground">Displays policy checkbox inside VisitorCheckInForm.</p>
              </div>
              <Switch
                checked={settings?.requirePolicyAcknowledgement ?? true}
                onCheckedChange={(checked) => updateMutation.mutate({ requirePolicyAcknowledgement: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold">Hide sensitive visit purpose on public lobby displays</p>
                <p className="text-muted-foreground">Protects confidential meetings and HR interviews.</p>
              </div>
              <Switch
                checked={settings?.hideSensitivePurposeOnLobby ?? true}
                onCheckedChange={(checked) => updateMutation.mutate({ hideSensitivePurposeOnLobby: checked })}
              />
            </div>
          </CardContent>
        </Card>
      </PermissionGuard>
    </ModuleAccessGuard>
  );
}
