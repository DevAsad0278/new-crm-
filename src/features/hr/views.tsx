"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { CalendarDays, Clock, FileCheck2, Lock, Plus, UserCheck, Users } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { getEntitlement, isEntitlementUsable } from "@/lib/entitlements";
import { hasPermission, maskEmail, maskPhone } from "@/lib/permissions";
import { formatCurrency, formatDate } from "@/lib/formatting";
import { useUiStore } from "@/lib/store/ui-store";
import { tenantPath } from "@/lib/utils";
import { useWorkspace } from "@/components/shell/workspace-context";
import { ModuleAccessGuard, useCanAccessModule } from "@/components/access";
import { ModuleNavigation } from "@/components/shell";
import { ChartCard, DataTable, DetailPanel, PageHeader, StatCard, StatusBadge } from "@/components/data-display";
import { DrawerForm, ExportMenu, PrivacyNoticeBanner } from "@/components/forms";
import { ErrorState, LoadingSkeleton } from "@/components/feedback";
import { Badge, Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectNative, Textarea } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import type {
  AttendanceRecord,
  DepartmentRecord,
  DesignationRecord,
  EmployeeRecord,
  HRDocumentRecord,
  LeaveBalance,
  LeaveRequestRecord,
  PayslipRecord,
  PerformanceReviewRecord,
  ShiftRecord,
} from "@/types/hr-payroll";
import type { AssetRecord } from "@/types/equipment-finance";

export function HRDashboardView() {
  const { organization, membership } = useWorkspace();
  const isEmployeeOnly = membership.hrRole === "employee";
  const canAccess = useCanAccessModule("hr");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "hr", "summary"),
    queryFn: () =>
      apiClient.get<{
        headcount: number;
        activeCount: number;
        onLeaveCount: number;
        pendingLeaves: number;
        attendancePresent: number;
        departments: DepartmentRecord[];
        recentEmployees: EmployeeRecord[];
      }>(`/api/v1/organizations/${organization.id}/hr/summary`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="hr">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="hr">
      <ModuleNavigation moduleKey="hr" />
      <PageHeader
        title={isEmployeeOnly ? "My HR Self-Service" : "Human Resources Overview"}
        description={
          isEmployeeOnly
            ? `Personal attendance, leave balances, and employment records (${organization.timezone}).`
            : `Workforce headcount, attendance, and leave approvals for ${organization.name}.`
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4 mb-6">
        <StatCard label="Headcount" value={data.headcount} hint={`${data.activeCount} active today`} icon={Users} />
        <StatCard label="Present / Remote" value={data.attendancePresent} hint={`Timezone: ${organization.timezone}`} icon={UserCheck} />
        <StatCard label="On Leave" value={data.onLeaveCount} hint="Approved absences" icon={CalendarDays} />
        <StatCard
          label="Pending Leave Approvals"
          value={data.pendingLeaves}
          trend={data.pendingLeaves > 0 ? "Action required" : "Clear"}
          trendTone={data.pendingLeaves > 0 ? "warning" : "success"}
          icon={Clock}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartCard title="Department Distribution" description="Active staff across organization departments">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.departments}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6DF" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: "#55625C" }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#55625C" }} />
                <Tooltip />
                <Bar dataKey="memberCount" fill="#144334" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Recent Employee Activity</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {data.recentEmployees.map((emp) => (
                <div key={emp.id} className="flex items-center justify-between py-2.5 text-xs">
                  <div>
                    <p className="font-semibold text-foreground">{emp.name}</p>
                    <p className="text-muted-foreground">{emp.designation} · {emp.department}</p>
                  </div>
                  <StatusBadge status={emp.status} />
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </ModuleAccessGuard>
  );
}

const createEmployeeSchema = z.object({
  name: z.string().min(2, "Full name is required."),
  email: z.string().email("Valid work email required."),
  department: z.string().min(2, "Department is required."),
  designation: z.string().min(2, "Designation is required."),
  location: z.string().min(2, "Location is required."),
});

export function EmployeesDirectoryView() {
  const { organization, membership } = useWorkspace();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [deptFilter, setDeptFilter] = React.useState("all");

  const canCreate = hasPermission(membership, "hr.employee.create");
  const canExport = hasPermission(membership, "hr.employee.export");
  const canAccess = useCanAccessModule("hr");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "hr", "employees"),
    queryFn: () => apiClient.get<{ items: EmployeeRecord[] }>(`/api/v1/organizations/${organization.id}/hr/employees`),
    enabled: canAccess,
  });

  const form = useForm<z.infer<typeof createEmployeeSchema>>({
    resolver: zodResolver(createEmployeeSchema),
    defaultValues: { name: "", email: "", department: "Operations", designation: "Coordinator", location: organization.country },
  });

  const createMutation = useMutation({
    mutationFn: (values: z.infer<typeof createEmployeeSchema>) =>
      apiClient.post(`/api/v1/organizations/${organization.id}/hr/employees`, values),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "hr", "employees") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "hr", "summary") });
      setDrawerOpen(false);
      form.reset();
      addToast({ title: "Employee record added", variant: "success" });
    },
    onError: (err: Error) => {
      addToast({ title: "Could not add employee", description: err.message, variant: "danger" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="hr">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const depts = Array.from(new Set(data.items.map((e) => e.department)));
  const filtered = deptFilter === "all" ? data.items : data.items.filter((e) => e.department === deptFilter);

  const columns: ColumnDef<EmployeeRecord, unknown>[] = [
    { accessorKey: "employeeCode", header: "ID", cell: ({ row }) => <span className="font-mono text-xs">{row.original.employeeCode}</span> },
    {
      accessorKey: "name",
      header: "Employee",
      cell: ({ row }) => (
        <div>
          <p className="font-semibold text-foreground">{row.original.name}</p>
          <p className="text-[11px] text-muted-foreground">{row.original.email}</p>
        </div>
      ),
    },
    { accessorKey: "department", header: "Department" },
    { accessorKey: "designation", header: "Designation" },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { accessorKey: "joinedAt", header: "Joining Date", cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.joinedAt)}</span> },
    { accessorKey: "managerName", header: "Manager" },
  ];

  return (
    <ModuleAccessGuard moduleKey="hr">
      <ModuleNavigation moduleKey="hr" />
      <PageHeader
        title="Employee Directory"
        description="Searchable workforce roster with department filtering and privacy-aware profile drilldown."
        actions={
          <>
            {canExport && (
              <ExportMenu
                data={filtered as unknown as Record<string, unknown>[]}
                filename={`${organization.slug}-employees`}
                privacyNotice="Exporting HR records is logged for compliance. Ensure local files are handled securely."
              />
            )}
            {canCreate && (
              <Button size="sm" onClick={() => setDrawerOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add Employee
              </Button>
            )}
          </>
        }
      />

      <DataTable
        data={filtered}
        columns={columns}
        searchPlaceholder="Search employee name, ID, or designation..."
        onRowClick={(emp) => router.push(tenantPath(organization.slug, `/hr/employees/${emp.id}`))}
        toolbarExtra={
          <SelectNative value={deptFilter} onChange={(e) => setDeptFilter(e.target.value)} className="w-44" aria-label="Filter by department">
            <option value="all">All departments</option>
            {depts.map((d) => <option key={d} value={d}>{d}</option>)}
          </SelectNative>
        }
        mobileCard={(e) => (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-sm font-semibold">{e.name}</span>
              <StatusBadge status={e.status} />
            </div>
            <p className="text-xs text-muted-foreground">{e.employeeCode} · {e.designation}</p>
            <p className="text-xs text-muted-foreground">{e.department} · Manager: {e.managerName}</p>
          </div>
        )}
      />

      <DrawerForm
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Add new employee"
        description="Creates an organization-scoped employee profile."
        isDirty={form.formState.isDirty}
        footer={
          <>
            <Button variant="outline" onClick={() => setDrawerOpen(false)}>Cancel</Button>
            <Button loading={createMutation.isPending} onClick={form.handleSubmit((v) => createMutation.mutate(v))}>
              Create Employee
            </Button>
          </>
        }
      >
        <form className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="empName">Full name</Label>
            <Input id="empName" {...form.register("name")} />
            {form.formState.errors.name && <p className="text-xs text-danger">{form.formState.errors.name.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="empEmail">Work email</Label>
            <Input id="empEmail" type="email" {...form.register("email")} />
            {form.formState.errors.email && <p className="text-xs text-danger">{form.formState.errors.email.message}</p>}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="empDept">Department</Label>
            <Input id="empDept" {...form.register("department")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="empDesig">Designation</Label>
            <Input id="empDesig" {...form.register("designation")} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="empLoc">Location</Label>
            <Input id="empLoc" {...form.register("location")} />
          </div>
        </form>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

export function EmployeeDetailView() {
  const params = useParams<{ employeeId: string }>();
  const { organization, membership, entitlements } = useWorkspace();
  const canViewPii = hasPermission(membership, "hr.employee.pii");
  const hasPayrollTab =
    isEntitlementUsable(getEntitlement(entitlements, "payroll")?.status) &&
    hasPermission(membership, "payroll.read");

  const canAccess = useCanAccessModule("hr");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "hr", `emp-${params.employeeId}`),
    queryFn: () =>
      apiClient.get<{
        employee: EmployeeRecord;
        attendance: AttendanceRecord[];
        leaves: LeaveRequestRecord[];
        documents: HRDocumentRecord[];
        assets: AssetRecord[];
        payslips: PayslipRecord[];
      }>(`/api/v1/organizations/${organization.id}/hr/employees/${params.employeeId}`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="hr">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const { employee: emp, attendance, leaves, documents, assets, payslips } = data;

  return (
    <ModuleAccessGuard moduleKey="hr">
      <ModuleNavigation moduleKey="hr" />
      <PageHeader
        title={emp.name}
        description={`${emp.employeeCode} · ${emp.designation} · ${emp.department}`}
        breadcrumbs={[
          { label: "HR", href: tenantPath(organization.slug, "/hr") },
          { label: "Employees", href: tenantPath(organization.slug, "/hr/employees") },
          { label: emp.name },
        ]}
        badge={<StatusBadge status={emp.status} />}
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="employment">Employment</TabsTrigger>
          <TabsTrigger value="personal">Personal & Contact</TabsTrigger>
          <TabsTrigger value="attendance">Attendance ({attendance.length})</TabsTrigger>
          <TabsTrigger value="leave">Leave ({leaves.length})</TabsTrigger>
          <TabsTrigger value="documents">Documents ({documents.length})</TabsTrigger>
          <TabsTrigger value="equipment">Equipment ({assets.length})</TabsTrigger>
          {hasPayrollTab && <TabsTrigger value="payroll">Payroll Summary</TabsTrigger>}
          <TabsTrigger value="activity">Activity</TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="grid gap-4 lg:grid-cols-2">
          <DetailPanel
            title="Profile Summary"
            items={[
              { label: "Employee ID", value: <span className="font-mono">{emp.employeeCode}</span> },
              { label: "Work Email", value: emp.email },
              { label: "Location", value: emp.location },
              { label: "Reporting Manager", value: emp.managerName },
              { label: "Joined Date", value: formatDate(emp.joinedAt) },
            ]}
          />
          <DetailPanel
            title="Schedule & Status"
            items={[
              { label: "Status", value: <StatusBadge status={emp.status} /> },
              { label: "Employment Type", value: emp.employmentType.replace("_", " ") },
              { label: "Shift Schedule", value: emp.workSchedule ?? "Standard Shift" },
            ]}
          />
        </TabsContent>

        <TabsContent value="employment">
          <DetailPanel
            title="Employment Assignment"
            items={[
              { label: "Department", value: emp.department },
              { label: "Designation", value: emp.designation },
              { label: "Reporting Manager", value: emp.managerName },
              { label: "Work Location", value: emp.location },
            ]}
          />
        </TabsContent>

        <TabsContent value="personal">
          {!canViewPii && (
            <PrivacyNoticeBanner message="Sensitive personal fields are masked because your role lacks hr.employee.pii permission." />
          )}
          <DetailPanel
            title="Personal & Emergency Information"
            items={[
              { label: "Phone", value: canViewPii ? emp.phone : maskPhone(emp.phone) },
              { label: "Personal Email", value: canViewPii ? (emp.personalEmail ?? "—") : maskEmail(emp.personalEmail ?? "user@example.com") },
              { label: "National ID", value: canViewPii ? (emp.nationalIdMasked ?? "—") : <span className="inline-flex items-center gap-1 text-muted-foreground"><Lock className="h-3 w-3" /> Restricted</span> },
              { label: "Emergency Contact", value: canViewPii ? (emp.emergencyContact ?? "—") : "Restricted" },
              { label: "Home Address", value: canViewPii ? (emp.address ?? "—") : "Restricted" },
            ]}
          />
        </TabsContent>

        <TabsContent value="attendance">
          <Card>
            <CardContent className="divide-y divide-border p-4 text-xs">
              {attendance.length === 0 ? (
                <p className="text-muted-foreground">No attendance records.</p>
              ) : (
                attendance.map((a) => (
                  <div key={a.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium">{formatDate(a.date)} ({a.timezone})</p>
                      <p className="text-muted-foreground">In: {a.clockIn ?? "—"} · Out: {a.clockOut ?? "—"}</p>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="leave">
          <Card>
            <CardContent className="divide-y divide-border p-4 text-xs">
              {leaves.length === 0 ? (
                <p className="text-muted-foreground">No leave requests recorded.</p>
              ) : (
                leaves.map((l) => (
                  <div key={l.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium">{l.leaveType} ({l.days} days)</p>
                      <p className="text-muted-foreground">{l.startDate} to {l.endDate} · {l.reason}</p>
                    </div>
                    <StatusBadge status={l.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="documents">
          <Card>
            <CardContent className="divide-y divide-border p-4 text-xs">
              {documents.length === 0 ? (
                <p className="text-muted-foreground">No HR documents uploaded.</p>
              ) : (
                documents.map((d) => (
                  <div key={d.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium">{d.title}</p>
                      <p className="text-muted-foreground">{d.category} · {d.fileSize}</p>
                    </div>
                    <StatusBadge status={d.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="equipment">
          <Card>
            <CardContent className="divide-y divide-border p-4 text-xs">
              {assets.length === 0 ? (
                <p className="text-muted-foreground">No assigned equipment in this workspace.</p>
              ) : (
                assets.map((a) => (
                  <div key={a.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-medium">{a.name}</p>
                      <p className="font-mono text-muted-foreground">{a.assetTag} · {a.serialNumber}</p>
                    </div>
                    <StatusBadge status={a.status} />
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </TabsContent>

        {hasPayrollTab && (
          <TabsContent value="payroll">
            <Card>
              <CardContent className="divide-y divide-border p-4 text-xs">
                {payslips.length === 0 ? (
                  <p className="text-muted-foreground">No released payslips.</p>
                ) : (
                  payslips.map((p) => (
                    <div key={p.id} className="flex items-center justify-between py-2.5">
                      <div>
                        <p className="font-medium">{p.periodLabel}</p>
                        <p className="text-muted-foreground">Paid {formatDate(p.payDate)}</p>
                      </div>
                      <span className="font-semibold tabular-nums">{formatCurrency(p.netPay, p.currency)}</span>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </TabsContent>
        )}

        <TabsContent value="activity">
          <Card>
            <CardContent className="p-5 text-xs text-muted-foreground">
              Joined {formatDate(emp.joinedAt)} under {emp.managerName}. All profile updates are audit logged.
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </ModuleAccessGuard>
  );
}

export function HRAttendanceView() {
  const { organization } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [correcting, setCorrecting] = React.useState<AttendanceRecord | null>(null);
  const [clockIn, setClockIn] = React.useState("09:00");
  const [clockOut, setClockOut] = React.useState("17:30");
  const [note, setNote] = React.useState("");

  const canAccess = useCanAccessModule("hr");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "hr", "attendance"),
    queryFn: () => apiClient.get<{ items: AttendanceRecord[] }>(`/api/v1/organizations/${organization.id}/hr/attendance`),
    enabled: canAccess,
  });

  const fixMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/hr/attendance`, {
        id: correcting?.id,
        clockIn,
        clockOut,
        note,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "hr", "attendance") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "hr", "summary") });
      setCorrecting(null);
      setNote("");
      addToast({ title: "Attendance correction saved", variant: "success" });
    },
    onError: (err: Error) => {
      addToast({ title: "Could not save correction", description: err.message, variant: "danger" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="hr">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const columns: ColumnDef<AttendanceRecord, unknown>[] = [
    { accessorKey: "employeeName", header: "Employee" },
    { accessorKey: "department", header: "Department" },
    { accessorKey: "date", header: "Date", cell: ({ row }) => <span className="tabular-nums">{row.original.date}</span> },
    {
      id: "punches",
      header: `Clock In / Out (${organization.timezone})`,
      cell: ({ row }) => (
        <span className="font-mono text-xs">
          {row.original.clockIn ?? "—"} → {row.original.clockOut ?? "—"}
        </span>
      ),
    },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    {
      id: "actions",
      header: "Action",
      cell: ({ row }) =>
        row.original.status === "missing_punch" || row.original.status === "late" ? (
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setClockIn(row.original.clockIn ?? "09:00");
              setClockOut(row.original.clockOut ?? "17:30");
              setCorrecting(row.original);
            }}
          >
            Correct Punch
          </Button>
        ) : (
          <span className="text-[11px] text-muted-foreground">{row.original.exceptionNote ?? "Verified"}</span>
        ),
    },
  ];

  return (
    <ModuleAccessGuard moduleKey="hr">
      <ModuleNavigation moduleKey="hr" />
      <PageHeader
        title="Attendance & Exceptions"
        description={`All timestamps displayed in organization timezone: ${organization.timezone}`}
      />
      <DataTable data={data.items} columns={columns} searchPlaceholder="Search attendance logs..." />

      <DrawerForm
        open={Boolean(correcting)}
        onOpenChange={(o) => !o && setCorrecting(null)}
        title={`Manual correction · ${correcting?.employeeName ?? ""}`}
        description={`Timezone: ${organization.timezone}`}
        footer={
          <>
            <Button variant="outline" onClick={() => setCorrecting(null)}>Cancel</Button>
            <Button disabled={!note.trim()} loading={fixMutation.isPending} onClick={() => fixMutation.mutate()}>
              Save Correction
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Clock In</Label>
              <Input value={clockIn} onChange={(e) => setClockIn(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Clock Out</Label>
              <Input value={clockOut} onChange={(e) => setClockOut(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Reason / Manager Note</Label>
            <Textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="Verified live seminar attendance..." />
          </div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

export function HRLeavesView() {
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canApprove = hasPermission(membership, "hr.leave.approve");
  const [drawerOpen, setDrawerOpen] = React.useState(false);
  const [leaveType, setLeaveType] = React.useState<"Annual Leave" | "Sick Leave" | "Personal Leave">("Annual Leave");
  const [startDate, setStartDate] = React.useState("2026-12-22");
  const [endDate, setEndDate] = React.useState("2026-12-23");
  const [reason, setReason] = React.useState("");

  const canAccess = useCanAccessModule("hr");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "hr", "leaves"),
    queryFn: () =>
      apiClient.get<{ balances: LeaveBalance[]; items: LeaveRequestRecord[] }>(
        `/api/v1/organizations/${organization.id}/hr/leaves`
      ),
    enabled: canAccess,
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/hr/leaves`, {
        leaveType,
        startDate,
        endDate,
        reason,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "hr", "leaves") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "hr", "summary") });
      setDrawerOpen(false);
      setReason("");
      addToast({ title: "Leave request submitted", variant: "success" });
    },
    onError: (err: Error) => {
      addToast({ title: "Could not submit leave request", description: err.message, variant: "danger" });
    },
  });

  const decisionMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: "approved" | "rejected" }) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/hr/leaves/${id}`, {
        status,
        decisionNote: status === "approved" ? "Approved by manager" : "Schedule conflict",
      }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "hr", "leaves") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "hr", "summary") });
      addToast({ title: `Leave request ${vars.status}`, variant: vars.status === "approved" ? "success" : "warning" });
    },
    onError: (err: Error) => {
      addToast({ title: "Could not update leave request", description: err.message, variant: "danger" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="hr">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="hr">
      <ModuleNavigation moduleKey="hr" />
      <PageHeader
        title="Leave Management"
        description="Leave balances, time-off requests, and manager approval queue."
        actions={
          <Button size="sm" onClick={() => setDrawerOpen(true)}>
            <Plus className="h-3.5 w-3.5" />
            Request Leave
          </Button>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {data.balances.map((b) => (
          <StatCard key={b.type} label={b.type} value={`${b.remaining} days`} hint={`${b.used} used of ${b.total} annual allowance`} />
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Leave Requests</CardTitle>
        </CardHeader>
        <CardContent className="divide-y divide-border">
          {data.items.map((lv) => (
            <div key={lv.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
              <div>
                <p className="font-semibold text-foreground">{lv.employeeName} · {lv.leaveType}</p>
                <p className="text-muted-foreground">
                  {lv.startDate} → {lv.endDate} ({lv.days} days) · {lv.reason}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={lv.status} />
                {canApprove && lv.status === "pending" && (
                  <>
                    <Button size="sm" variant="outline" onClick={() => decisionMutation.mutate({ id: lv.id, status: "approved" })}>
                      Approve
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => decisionMutation.mutate({ id: lv.id, status: "rejected" })}>
                      Reject
                    </Button>
                  </>
                )}
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <DrawerForm
        open={drawerOpen}
        onOpenChange={setDrawerOpen}
        title="Submit leave request"
        footer={
          <>
            <Button variant="outline" onClick={() => setDrawerOpen(false)}>Cancel</Button>
            <Button disabled={!reason.trim()} loading={submitMutation.isPending} onClick={() => submitMutation.mutate()}>
              Submit Request
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label>Leave type</Label>
            <SelectNative value={leaveType} onChange={(e) => setLeaveType(e.target.value as typeof leaveType)}>
              <option value="Annual Leave">Annual Leave</option>
              <option value="Sick Leave">Sick Leave</option>
              <option value="Personal Leave">Personal Leave</option>
            </SelectNative>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Start date</Label>
              <Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>End date</Label>
              <Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Reason</Label>
            <Textarea value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Coverage arranged with team lead..." />
          </div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

interface HRSimpleItem {
  id?: string;
  name?: string;
  title?: string;
  employeeName?: string;
  status?: string;
  code?: string;
  level?: string;
  headName?: string;
  memberCount?: number;
  timeRange?: string;
  timezone?: string;
  days?: string;
  cycle?: string;
  rating?: string;
  category?: string;
  fileSize?: string;
  designation?: string;
  department?: string;
}

export function HRSimpleResourceView({
  resource,
  title,
  description,
}: {
  resource: "departments" | "designations" | "shifts" | "performance" | "documents" | "reports";
  title: string;
  description: string;
}) {
  const { organization } = useWorkspace();
  const canAccess = useCanAccessModule("hr");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "hr", resource),
    queryFn: () =>
      apiClient.get<{ items: HRSimpleItem[] }>(
        `/api/v1/organizations/${organization.id}/hr/${resource === "reports" ? "employees" : resource}`
      ),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="hr">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="hr">
      <ModuleNavigation moduleKey="hr" />
      <PageHeader title={title} description={description} />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.items.map((d, idx) => {
          return (
            <Card key={String(d.id ?? idx)}>
              <CardContent className="p-5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {d.name ?? d.title ?? d.employeeName}
                  </span>
                  {d.status && <StatusBadge status={d.status} />}
                  {d.code && <Badge variant="neutral">{d.code}</Badge>}
                  {d.level && <Badge variant="primary">{d.level}</Badge>}
                </div>
                <p className="text-muted-foreground">
                  {d.headName ? `Head: ${d.headName} · ${d.memberCount} members` : null}
                  {d.timeRange ? `${d.timeRange} (${d.timezone}) · ${d.days}` : null}
                  {d.cycle ? `${d.cycle} · Rating: ${d.rating}` : null}
                  {d.category ? `${d.category} · ${d.fileSize}` : null}
                  {d.designation ? `${d.designation} · ${d.department}` : null}
                </p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </ModuleAccessGuard>
  );
}
