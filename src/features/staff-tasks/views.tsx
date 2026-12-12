"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { AlertTriangle, CheckCircle2, CheckSquare, Clock, ListChecks, Plus, Users } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { hasPermission } from "@/lib/permissions";
import { formatDate, formatDateTime } from "@/lib/formatting";
import { useUiStore } from "@/lib/store/ui-store";
import { tenantPath } from "@/lib/utils";
import { useWorkspace } from "@/components/shell/workspace-context";
import { ModuleAccessGuard, useCanAccessModule } from "@/components/access";
import { ModuleNavigation } from "@/components/shell";
import { AuditTimeline, DataTable, DetailPanel, PageHeader, StatCard, StatusBadge } from "@/components/data-display";
import { ConfirmDialog, ErrorState, LoadingSkeleton } from "@/components/feedback";
import { DrawerForm } from "@/components/forms";
import { Badge, Card, CardContent, CardHeader, CardTitle, ProgressBar } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, SelectNative, Textarea } from "@/components/ui/input";
import { Checkbox, Switch } from "@/components/ui/overlays";
import type { StaffTaskRecord, TaskPriority, TaskStatus } from "@/types/operations";

export function TaskPriorityBadge({ priority }: { priority: TaskPriority }) {
  const variant =
    priority === "urgent"
      ? "danger"
      : priority === "high"
        ? "warning"
        : priority === "medium"
          ? "info"
          : "neutral";
  return <Badge variant={variant} className="capitalize">{priority}</Badge>;
}

export function TaskActivityTimeline({ activities }: { activities: StaffTaskRecord["activities"] }) {
  const { organization } = useWorkspace();
  return (
    <AuditTimeline
      events={activities.map((a) => ({
        id: a.id,
        actor: a.actorName,
        summary: a.summary,
        timestamp: formatDateTime(a.timestamp, organization.timezone),
      }))}
    />
  );
}

const BOARD_COLUMNS: { status: TaskStatus; label: string }[] = [
  { status: "todo", label: "To Do" },
  { status: "in_progress", label: "In Progress" },
  { status: "blocked", label: "Blocked" },
  { status: "in_review", label: "In Review" },
  { status: "completed", label: "Completed" },
];

export function StaffTasksDashboardView() {
  const { organization, membership, user } = useWorkspace();
  const role = membership.tasksRole ?? (hasPermission(membership, "staff_tasks.settings.manage") ? "admin" : hasPermission(membership, "staff_tasks.task.assign") ? "manager" : "staff");
  const canAccess = useCanAccessModule("staff_tasks");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "staff_tasks", "tasks"),
    queryFn: () => apiClient.get<{ items: StaffTaskRecord[] }>(`/api/v1/organizations/${organization.id}/staff-tasks/tasks`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="staff_tasks">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const tasks = data.items;
  const myTasks = tasks.filter((t) => t.assigneeName === user.name || t.assigneeId === user.id);
  const awaitingReview = tasks.filter((t) => t.status === "in_review");
  const blockedOrOverdue = tasks.filter((t) => t.status === "blocked" || (t.dueAt < "2026-12-12" && t.status !== "completed"));

  return (
    <ModuleAccessGuard moduleKey="staff_tasks">
      <ModuleNavigation moduleKey="staff_tasks" />
      <PageHeader
        title={
          role === "admin"
            ? "Staff Tasks Administration"
            : role === "manager"
              ? "Manager Task Control"
              : "My Staff Tasks"
        }
        description={
          role === "staff"
            ? "Track your assigned operational deliverables, checklists, and review submissions."
            : "Coordinate team workload, task priorities, overdue items, and manager completion approvals."
        }
        badge={
          <Badge variant={role === "manager" ? "primary" : role === "admin" ? "accent" : "neutral"}>
            {role === "admin" ? "Task Admin View" : role === "manager" ? "Manager View" : "Staff Member View"}
          </Badge>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label={role === "staff" ? "Assigned to Me" : "Organization Tasks"}
          value={role === "staff" ? myTasks.length : tasks.length}
          icon={CheckSquare}
        />
        <StatCard label="In Progress" value={tasks.filter((t) => t.status === "in_progress").length} icon={Clock} />
        <StatCard label="Awaiting Review" value={awaitingReview.length} trend={awaitingReview.length > 0 ? "Review queue" : "Clear"} trendTone={awaitingReview.length > 0 ? "warning" : "success"} icon={ListChecks} />
        <StatCard label="Blocked / Overdue" value={blockedOrOverdue.length} trendTone={blockedOrOverdue.length > 0 ? "danger" : "success"} icon={AlertTriangle} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader><CardTitle>{role === "staff" ? "My Active Tasks" : "Awaiting Manager Review"}</CardTitle></CardHeader>
          <CardContent className="divide-y divide-border">
            {(role === "staff" ? myTasks : awaitingReview.length > 0 ? awaitingReview : tasks).map((t) => (
              <Link
                key={t.id}
                href={tenantPath(organization.slug, `/staff-tasks/tasks/${t.id}`)}
                className="flex items-center justify-between gap-3 py-3 text-xs hover:bg-surface-subtle"
              >
                <div>
                  <p className="font-semibold text-foreground">{t.title}</p>
                  <p className="text-muted-foreground">Assignee: {t.assigneeName} · Due {formatDate(t.dueAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <TaskPriorityBadge priority={t.priority} />
                  <StatusBadge status={t.status} />
                </div>
              </Link>
            ))}
          </CardContent>
        </Card>

        <Card>
          <CardHeader><CardTitle>Team Workload Distribution</CardTitle></CardHeader>
          <CardContent className="space-y-3 text-xs">
            {["Riley Chen", "Morgan Ellis", "Sam Taylor"].map((person) => {
              const count = tasks.filter((t) => t.assigneeName === person && t.status !== "completed").length;
              return (
                <div key={person} className="space-y-1">
                  <div className="flex justify-between">
                    <span className="font-medium text-foreground">{person}</span>
                    <span className="text-muted-foreground tabular-nums">{count} open tasks</span>
                  </div>
                  <ProgressBar value={Math.min(100, count * 25)} />
                </div>
              );
            })}
          </CardContent>
        </Card>
      </div>
    </ModuleAccessGuard>
  );
}

export function StaffTaskBoardView() {
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canCreate = hasPermission(membership, "staff_tasks.task.create");
  const canUpdate = hasPermission(membership, "staff_tasks.task.update");
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [assignee, setAssignee] = React.useState("Riley Chen");
  const [priority, setPriority] = React.useState<TaskPriority>("medium");
  const [dueAt, setDueAt] = React.useState("2026-12-20");
  const [requiresReview, setRequiresReview] = React.useState(true);

  const canAccess = useCanAccessModule("staff_tasks");
  const queryKey = queryKeys.org.moduleData(organization.id, "staff_tasks", "tasks");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => apiClient.get<{ items: StaffTaskRecord[] }>(`/api/v1/organizations/${organization.id}/staff-tasks/tasks`),
    enabled: canAccess,
  });

  const moveMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: TaskStatus }) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/staff-tasks/tasks/${id}`, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      addToast({ title: "Task status updated", variant: "success" });
    },
    onError: (err) => {
      addToast({ title: "Move blocked", description: err.message, variant: "danger" });
    },
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/staff-tasks/tasks`, {
        title,
        description,
        assigneeName: assignee,
        priority,
        dueAt,
        requiresReview,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      setOpen(false);
      setTitle("");
      setDescription("");
      addToast({ title: "Task created and assigned", variant: "success" });
    },
    onError: (err) => {
      addToast({ title: "Failed to create task", description: err.message, variant: "danger" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="staff_tasks">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="staff_tasks">
      <ModuleNavigation moduleKey="staff_tasks" />
      <PageHeader
        title="Task Board"
        description="Drag tasks across columns or use the accessible status dropdown on each card."
        actions={
          canCreate ? (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Create Task
            </Button>
          ) : null
        }
      />

      <div className="grid gap-4 md:grid-cols-3 xl:grid-cols-5">
        {BOARD_COLUMNS.map((col) => {
          const items = data.items.filter((t) => t.status === col.status);
          return (
            <div
              key={col.status}
              onDragOver={(e) => canUpdate && e.preventDefault()}
              onDrop={(e) => {
                if (!canUpdate) return;
                const taskId = e.dataTransfer.getData("text/plain");
                if (taskId) moveMutation.mutate({ id: taskId, status: col.status });
              }}
              className="flex min-h-[340px] flex-col rounded-[var(--radius-md)] border border-border bg-surface-subtle p-3"
            >
              <div className="mb-3 flex items-center justify-between border-b border-border pb-2">
                <span className="text-xs font-semibold text-foreground">{col.label}</span>
                <Badge variant="neutral" className="tabular-nums">{items.length}</Badge>
              </div>
              <div className="space-y-2.5">
                {items.map((task) => (
                  <Card
                    key={task.id}
                    draggable={canUpdate}
                    onDragStart={(e) => e.dataTransfer.setData("text/plain", task.id)}
                  >
                    <CardContent className="p-3 space-y-2 text-xs">
                      <div className="flex items-start justify-between gap-1.5">
                        <Link
                          href={tenantPath(organization.slug, `/staff-tasks/tasks/${task.id}`)}
                          className="font-semibold text-foreground hover:text-primary"
                        >
                          {task.title}
                        </Link>
                        <TaskPriorityBadge priority={task.priority} />
                      </div>
                      <p className="text-[11px] text-muted-foreground">
                        {task.assigneeName} · Due {formatDate(task.dueAt)}
                      </p>
                      <ProgressBar value={task.progress} />
                      {canUpdate && (
                        <SelectNative
                          aria-label={`Change status for ${task.title}`}
                          value={task.status}
                          onChange={(e) => moveMutation.mutate({ id: task.id, status: e.target.value as TaskStatus })}
                          className="h-7 text-[11px]"
                        >
                          {BOARD_COLUMNS.map((opt) => (
                            <option key={opt.status} value={opt.status}>{opt.label}</option>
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

      <DrawerForm
        open={open}
        onOpenChange={setOpen}
        title="Create staff task"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!title.trim()} loading={createMutation.isPending} onClick={() => createMutation.mutate()}>Create Task</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Task Title *</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Description</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Instructions or deliverables..." /></div>
          <div className="space-y-1.5">
            <Label>Assignee</Label>
            <SelectNative value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              <option value="Riley Chen">Riley Chen</option>
              <option value="Morgan Ellis">Morgan Ellis</option>
              <option value="Eva Chen">Eva Chen</option>
              <option value="Noah Williams">Noah Williams</option>
            </SelectNative>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>Priority</Label>
              <SelectNative value={priority} onChange={(e) => setPriority(e.target.value as TaskPriority)}>
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </SelectNative>
            </div>
            <div className="space-y-1.5"><Label>Due Date</Label><Input type="date" value={dueAt} onChange={(e) => setDueAt(e.target.value)} /></div>
          </div>
          <label className="flex items-center gap-2 text-xs cursor-pointer">
            <Checkbox checked={requiresReview} onCheckedChange={(v) => setRequiresReview(Boolean(v))} />
            <span>Require manager review before completion</span>
          </label>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

export function StaffTaskListView({ filterMode }: { filterMode: "all" | "my" | "assigned_by_me" }) {
  const { organization, user, membership } = useWorkspace();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canAssign = hasPermission(membership, "staff_tasks.task.assign");
  const canAccess = useCanAccessModule("staff_tasks");

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "staff_tasks", "tasks"),
    queryFn: () => apiClient.get<{ items: StaffTaskRecord[] }>(`/api/v1/organizations/${organization.id}/staff-tasks/tasks`),
    enabled: canAccess,
  });

  const bulkStatusMutation = useMutation({
    mutationFn: (ids: string[]) =>
      Promise.all(
        ids.map((id) =>
          apiClient.patch(`/api/v1/organizations/${organization.id}/staff-tasks/tasks/${id}`, { status: "in_progress" })
        )
      ),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "staff_tasks", "tasks") });
      addToast({ title: "Selected tasks updated", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="staff_tasks">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const items =
    filterMode === "my"
      ? data.items.filter((t) => t.assigneeName === user.name || t.assigneeId === user.id)
      : filterMode === "assigned_by_me"
        ? data.items.filter((t) => t.createdByName === user.name)
        : data.items;

  const columns: ColumnDef<StaffTaskRecord, unknown>[] = [
    { accessorKey: "title", header: "Task Title" },
    { accessorKey: "assigneeName", header: "Assignee" },
    { accessorKey: "priority", header: "Priority", cell: ({ row }) => <TaskPriorityBadge priority={row.original.priority} /> },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
    { accessorKey: "dueAt", header: "Due Date", cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.dueAt)}</span> },
    { accessorKey: "progress", header: "Progress", cell: ({ row }) => <span className="tabular-nums">{row.original.progress}%</span> },
  ];

  return (
    <ModuleAccessGuard moduleKey="staff_tasks">
      <ModuleNavigation moduleKey="staff_tasks" />
      <PageHeader
        title={filterMode === "my" ? "My Tasks" : filterMode === "assigned_by_me" ? "Assigned by Me" : "Task List"}
        description={`Timezone: ${organization.timezone}`}
      />
      <DataTable
        data={items}
        columns={columns}
        enableRowSelection={canAssign}
        bulkActions={(rows, clear) => (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              bulkStatusMutation.mutate(rows.map((r) => r.id));
              clear();
            }}
          >
            Mark In Progress
          </Button>
        )}
        onRowClick={(t) => router.push(tenantPath(organization.slug, `/staff-tasks/tasks/${t.id}`))}
      />
    </ModuleAccessGuard>
  );
}

export function StaffTaskDetailView() {
  const params = useParams<{ taskId: string }>();
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [comment, setComment] = React.useState("");
  const [newChecklistItem, setNewChecklistItem] = React.useState("");
  const [approveOpen, setApproveOpen] = React.useState(false);
  const [returnOpen, setReturnOpen] = React.useState(false);

  const canApprove = hasPermission(membership, "staff_tasks.task.approve");
  const canAccess = useCanAccessModule("staff_tasks");

  const queryKey = queryKeys.org.moduleData(organization.id, "staff_tasks", `task-${params.taskId}`);
  const { data, isLoading, error, refetch } = useQuery({
    queryKey,
    queryFn: () => apiClient.get<{ task: StaffTaskRecord }>(`/api/v1/organizations/${organization.id}/staff-tasks/tasks/${params.taskId}`),
    enabled: canAccess,
  });

  const patchTask = useMutation({
    mutationFn: (payload: Record<string, unknown>) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/staff-tasks/tasks/${params.taskId}`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "staff_tasks", "tasks") });
      setComment("");
      setApproveOpen(false);
    },
    onError: (err) => {
      addToast({ title: "Action failed", description: err.message, variant: "danger" });
    },
  });

  const addChecklistMutation = useMutation({
    mutationFn: (label: string) =>
      apiClient.post(`/api/v1/organizations/${organization.id}/staff-tasks/tasks/${params.taskId}/checklist`, { label }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      setNewChecklistItem("");
    },
  });

  const returnMutation = useMutation({
    mutationFn: (reviewNote: string) =>
      apiClient.post(`/api/v1/organizations/${organization.id}/staff-tasks/tasks/${params.taskId}/return`, { reviewNote }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "staff_tasks", "tasks") });
      setReturnOpen(false);
      addToast({ title: "Task returned for revision", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="staff_tasks">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const t = data.task;

  return (
    <ModuleAccessGuard moduleKey="staff_tasks">
      <ModuleNavigation moduleKey="staff_tasks" />
      <PageHeader
        title={t.title}
        description={`${t.department} · Assigned to ${t.assigneeName} by ${t.createdByName}`}
        badge={
          <div className="flex items-center gap-2">
            <TaskPriorityBadge priority={t.priority} />
            <StatusBadge status={t.status} />
          </div>
        }
        actions={
          <div className="flex flex-wrap gap-2">
            {t.status !== "in_review" && t.status !== "completed" && (
              <Button size="sm" variant="outline" onClick={() => patchTask.mutate({ status: "in_review" })}>
                Submit for Review
              </Button>
            )}
            {canApprove && t.status === "in_review" && (
              <>
                <Button size="sm" onClick={() => setApproveOpen(true)}>
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Approve Completion
                </Button>
                <Button size="sm" variant="outline" onClick={() => setReturnOpen(true)}>
                  Return for Revision
                </Button>
              </>
            )}
          </div>
        }
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-4">
          <Card>
            <CardHeader><CardTitle>Instructions & Checklist</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-xs">
              <p className="text-foreground leading-relaxed">{t.description || "No detailed instructions provided."}</p>
              <div className="space-y-1.5">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Completion Progress</span>
                  <span className="font-semibold tabular-nums">{t.progress}%</span>
                </div>
                <ProgressBar value={t.progress} />
              </div>
              {t.checklist.length > 0 && (
                <div className="space-y-2 border-t border-border pt-3">
                  {t.checklist.map((item) => (
                    <label key={item.id} className="flex items-center gap-2.5 cursor-pointer">
                      <Checkbox
                        checked={item.done}
                        onCheckedChange={() => patchTask.mutate({ toggleChecklistId: item.id })}
                      />
                      <span className={item.done ? "line-through text-muted-foreground" : "text-foreground"}>
                        {item.label}
                      </span>
                    </label>
                  ))}
                </div>
              )}
              <div className="flex gap-2 pt-2">
                <Input
                  value={newChecklistItem}
                  onChange={(e) => setNewChecklistItem(e.target.value)}
                  placeholder="Add checklist item..."
                  className="h-8 text-xs"
                />
                <Button
                  size="sm"
                  variant="outline"
                  disabled={!newChecklistItem.trim()}
                  loading={addChecklistMutation.isPending}
                  onClick={() => addChecklistMutation.mutate(newChecklistItem)}
                >
                  Add
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Comments</CardTitle></CardHeader>
            <CardContent className="space-y-4 text-xs">
              <div className="space-y-2">
                <Textarea value={comment} onChange={(e) => setComment(e.target.value)} placeholder="Add status update or review note..." />
                <Button size="sm" disabled={!comment.trim()} loading={patchTask.isPending} onClick={() => patchTask.mutate({ comment })}>
                  Post Comment
                </Button>
              </div>
              <div className="divide-y divide-border">
                {t.comments.map((c) => (
                  <div key={c.id} className="py-2.5">
                    <div className="flex justify-between">
                      <span className="font-semibold">{c.authorName} ({c.authorRole})</span>
                      <span className="text-muted-foreground">{formatDateTime(c.createdAt, organization.timezone)}</span>
                    </div>
                    <p className="mt-1">{c.body}</p>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-5 space-y-4">
          <DetailPanel
            title="Task Metadata"
            items={[
              { label: "Assignee", value: t.assigneeName },
              { label: "Creator", value: t.createdByName },
              { label: "Start / Due", value: `${formatDate(t.startAt)} → ${formatDate(t.dueAt)}` },
              { label: "Review Required", value: t.requiresReview ? "Manager approval required" : "Self-completing" },
              ...(t.relatedRecord
                ? [{ label: "Linked Record", value: <Link href={tenantPath(organization.slug, t.relatedRecord.href)} className="text-primary underline">{t.relatedRecord.label}</Link> }]
                : []),
            ]}
          />
          <Card>
            <CardHeader><CardTitle>Activity Timeline</CardTitle></CardHeader>
            <CardContent><TaskActivityTimeline activities={t.activities} /></CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={approveOpen}
        onOpenChange={setApproveOpen}
        title="Approve task completion?"
        description="Marks this task completed and logs approval in the activity timeline."
        confirmLabel="Approve & Complete"
        requireReason
        reasonLabel="Approval note"
        onConfirm={(note) => {
          patchTask.mutate(
            { status: "completed", reviewNote: note },
            { onSuccess: () => addToast({ title: "Task approved and completed", variant: "success" }) }
          );
        }}
      />
      <ConfirmDialog
        open={returnOpen}
        onOpenChange={setReturnOpen}
        title="Return task for revision?"
        description="Moves this task back to In Progress with your feedback."
        confirmLabel="Return Task"
        requireReason
        reasonLabel="Feedback note"
        onConfirm={(note) => returnMutation.mutate(note ?? "")}
      />
    </ModuleAccessGuard>
  );
}

export function StaffTasksSecondaryView({ kind }: { kind: "calendar" | "projects" | "teams" | "reports" | "settings" }) {
  const { organization } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canAccess = useCanAccessModule("staff_tasks");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "staff_tasks", "tasks"),
    queryFn: () => apiClient.get<{ items: StaffTaskRecord[] }>(`/api/v1/organizations/${organization.id}/staff-tasks/tasks`),
    enabled: canAccess && kind !== "settings",
  });

  const settingsQueryKey = queryKeys.org.moduleData(organization.id, "staff_tasks", "settings");
  const settingsQuery = useQuery({
    queryKey: settingsQueryKey,
    queryFn: () =>
      apiClient.get<{ settings: { requireReviewForCompliance: boolean; allowSelfComplete: boolean } }>(
        `/api/v1/organizations/${organization.id}/staff-tasks/settings`
      ),
    enabled: canAccess && kind === "settings",
  });

  const updateSettingsMutation = useMutation({
    mutationFn: (payload: { requireReviewForCompliance?: boolean; allowSelfComplete?: boolean }) =>
      apiClient.patch(`/api/v1/organizations/${organization.id}/staff-tasks/settings`, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: settingsQueryKey });
      addToast({ title: "Workflow setting updated", variant: "success" });
    },
  });

  if (kind === "settings") {
    return (
      <ModuleAccessGuard moduleKey="staff_tasks" requiredPermissions={["staff_tasks.settings.manage"]}>
        <ModuleNavigation moduleKey="staff_tasks" />
        <PageHeader title="Task Workflow Settings" description="Configure approval requirements and task categories." />
        <Card>
          <CardContent className="p-6 space-y-4 text-xs">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <p className="font-semibold">Require manager approval for Compliance & Reporting tasks</p>
                <p className="text-muted-foreground">Routes completed deliverables to In Review before closing.</p>
              </div>
              <Switch
                checked={settingsQuery.data?.settings?.requireReviewForCompliance ?? true}
                onCheckedChange={(checked) => updateSettingsMutation.mutate({ requireReviewForCompliance: checked })}
              />
            </div>
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold">Allow staff to self-complete non-review tasks</p>
                <p className="text-muted-foreground">Permits direct completion when review is not required.</p>
              </div>
              <Switch
                checked={settingsQuery.data?.settings?.allowSelfComplete ?? true}
                onCheckedChange={(checked) => updateSettingsMutation.mutate({ allowSelfComplete: checked })}
              />
            </div>
          </CardContent>
        </Card>
      </ModuleAccessGuard>
    );
  }

  if (!canAccess) return <ModuleAccessGuard moduleKey="staff_tasks">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="staff_tasks">
      <ModuleNavigation moduleKey="staff_tasks" />
      <PageHeader
        title={`Staff Tasks · ${kind.charAt(0).toUpperCase() + kind.slice(1)}`}
        description={`Schedules displayed in tenant timezone: ${organization.timezone}`}
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.items.map((t) => (
          <Card key={t.id}>
            <CardContent className="p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-sm">{t.title}</span>
                <StatusBadge status={t.status} />
              </div>
              <p className="text-muted-foreground">{t.assigneeName} · {t.category} · Due {formatDate(t.dueAt)}</p>
              <ProgressBar value={t.progress} />
            </CardContent>
          </Card>
        ))}
      </div>
    </ModuleAccessGuard>
  );
}
