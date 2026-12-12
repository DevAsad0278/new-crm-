"use client";

import * as React from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { ColumnDef } from "@tanstack/react-table";
import { Briefcase, Calendar, FileCheck, Lock, Plus, Users } from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { hasPermission } from "@/lib/permissions";
import { formatDate, formatDateTime } from "@/lib/formatting";
import { useUiStore } from "@/lib/store/ui-store";
import { tenantPath } from "@/lib/utils";
import { useWorkspace } from "@/components/shell/workspace-context";
import { ModuleAccessGuard, useCanAccessModule } from "@/components/access";
import { ModuleNavigation } from "@/components/shell";
import { DataTable, DetailPanel, PageHeader, StatCard, StatusBadge } from "@/components/data-display";
import { DrawerForm, PrivacyNoticeBanner } from "@/components/forms";
import { ErrorState, LoadingSkeleton } from "@/components/feedback";
import { Badge, Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/overlays";
import type { CandidateRecord, InterviewRecord, JobOpeningRecord } from "@/types/crm-recruitment";

export function RecruitmentDashboardView() {
  const { organization } = useWorkspace();
  const canAccess = useCanAccessModule("recruitment");
  const jobsQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "recruitment", "jobs"),
    queryFn: () => apiClient.get<{ items: JobOpeningRecord[] }>(`/api/v1/organizations/${organization.id}/recruitment/jobs`),
    enabled: canAccess,
  });
  const candsQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "recruitment", "candidates"),
    queryFn: () => apiClient.get<{ items: CandidateRecord[] }>(`/api/v1/organizations/${organization.id}/recruitment/candidates`),
    enabled: canAccess,
  });
  const intsQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "recruitment", "interviews"),
    queryFn: () => apiClient.get<{ items: InterviewRecord[] }>(`/api/v1/organizations/${organization.id}/recruitment/interviews`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="recruitment">{null}</ModuleAccessGuard>;
  if (jobsQuery.isLoading || candsQuery.isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (jobsQuery.error || !jobsQuery.data) return <ErrorState error={jobsQuery.error} onRetry={() => jobsQuery.refetch()} />;

  const jobs = jobsQuery.data.items;
  const cands = candsQuery.data?.items ?? [];
  const ints = intsQuery.data?.items ?? [];

  return (
    <ModuleAccessGuard moduleKey="recruitment">
      <ModuleNavigation moduleKey="recruitment" />
      <PageHeader title="Recruitment & Hiring" description="Open requisitions, applicant pipeline, interviews, and confidential offers." />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Open Jobs" value={jobs.filter((j) => j.status === "published").length} hint={`${jobs.length} total requisitions`} icon={Briefcase} />
        <StatCard label="Active Candidates" value={cands.length} icon={Users} />
        <StatCard label="Upcoming Interviews" value={ints.filter((i) => i.status === "scheduled").length} icon={Calendar} />
        <StatCard label="Offers Awaiting Response" value={cands.filter((c) => c.stage === "offer").length} icon={FileCheck} />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="divide-y divide-border p-5">
            {jobs.map((job) => (
              <div key={job.id} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-foreground">{job.title}</p>
                  <p className="text-muted-foreground">{job.department} · {job.location} · {job.applicantCount} applicants</p>
                </div>
                <StatusBadge status={job.status} />
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="divide-y divide-border p-5">
            {ints.map((iv) => (
              <div key={iv.id} className="flex items-center justify-between py-2.5 text-xs">
                <div>
                  <p className="font-semibold text-foreground">{iv.candidateName} — {iv.jobTitle}</p>
                  <p className="text-muted-foreground">{formatDateTime(iv.scheduledAt, iv.timezone)} ({iv.timezone})</p>
                </div>
                <StatusBadge status={iv.status} />
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </ModuleAccessGuard>
  );
}

export function RecruitmentJobsView() {
  const { organization, membership } = useWorkspace();
  const router = useRouter();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canManage = hasPermission(membership, "recruitment.job.manage");
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [dept, setDept] = React.useState("Commercial");
  const [loc, setLoc] = React.useState("London");

  const canAccess = useCanAccessModule("recruitment");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "recruitment", "jobs"),
    queryFn: () => apiClient.get<{ items: JobOpeningRecord[] }>(`/api/v1/organizations/${organization.id}/recruitment/jobs`),
    enabled: canAccess,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/recruitment/jobs`, { title, department: dept, location: loc }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "recruitment", "jobs") });
      setOpen(false);
      setTitle("");
      addToast({ title: "Job requisition published", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="recruitment">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const columns: ColumnDef<JobOpeningRecord, unknown>[] = [
    { accessorKey: "title", header: "Job Title" },
    { accessorKey: "department", header: "Department" },
    { accessorKey: "location", header: "Location" },
    { accessorKey: "hiringManager", header: "Hiring Manager" },
    { accessorKey: "applicantCount", header: "Applicants", cell: ({ row }) => <span className="tabular-nums">{row.original.applicantCount}</span> },
    { accessorKey: "status", header: "Status", cell: ({ row }) => <StatusBadge status={row.original.status} /> },
  ];

  return (
    <ModuleAccessGuard moduleKey="recruitment">
      <ModuleNavigation moduleKey="recruitment" />
      <PageHeader
        title="Job Openings"
        description="Manage draft, published, paused, and closed requisitions."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              Create Requisition
            </Button>
          ) : null
        }
      />
      <DataTable
        data={data.items}
        columns={columns}
        searchPlaceholder="Search job title or department..."
        onRowClick={(j) => router.push(tenantPath(organization.slug, `/recruitment/jobs/${j.id}`))}
      />
      <DrawerForm
        open={open}
        onOpenChange={setOpen}
        title="New job requisition"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!title.trim()} loading={createMutation.isPending} onClick={() => createMutation.mutate()}>Publish Job</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Role Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Department</Label><Input value={dept} onChange={(e) => setDept(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Location</Label><Input value={loc} onChange={(e) => setLoc(e.target.value)} /></div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

export function RecruitmentCandidatesView() {
  const { organization } = useWorkspace();
  const router = useRouter();
  const canAccess = useCanAccessModule("recruitment");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "recruitment", "candidates"),
    queryFn: () => apiClient.get<{ items: CandidateRecord[] }>(`/api/v1/organizations/${organization.id}/recruitment/candidates`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="recruitment">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const columns: ColumnDef<CandidateRecord, unknown>[] = [
    { accessorKey: "name", header: "Candidate" },
    { accessorKey: "jobTitle", header: "Applied Role" },
    { accessorKey: "source", header: "Source" },
    { accessorKey: "appliedAt", header: "Applied", cell: ({ row }) => <span className="tabular-nums">{formatDate(row.original.appliedAt)}</span> },
    { accessorKey: "stage", header: "Stage", cell: ({ row }) => <StatusBadge status={row.original.stage} /> },
  ];

  return (
    <ModuleAccessGuard moduleKey="recruitment">
      <ModuleNavigation moduleKey="recruitment" />
      <PageHeader title="Candidates" description="Inspect applicant profiles, interview scorecards, and restricted offer packages." />
      <DataTable
        data={data.items}
        columns={columns}
        searchPlaceholder="Search candidate or job..."
        onRowClick={(c) => router.push(tenantPath(organization.slug, `/recruitment/candidates/${c.id}`))}
      />
    </ModuleAccessGuard>
  );
}

export function RecruitmentCandidateDetailView() {
  const params = useParams<{ candidateId: string }>();
  const { organization, membership } = useWorkspace();
  const canReadRestricted = hasPermission(membership, "recruitment.feedback.read");

  const canAccess = useCanAccessModule("recruitment");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "recruitment", `cand-${params.candidateId}`),
    queryFn: () => apiClient.get<{ candidate: CandidateRecord }>(`/api/v1/organizations/${organization.id}/recruitment/candidates/${params.candidateId}`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="recruitment">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const c = data.candidate;

  return (
    <ModuleAccessGuard moduleKey="recruitment">
      <ModuleNavigation moduleKey="recruitment" />
      <PageHeader
        title={c.name}
        description={`${c.jobTitle} · Applied ${formatDate(c.appliedAt)}`}
        badge={<StatusBadge status={c.stage} />}
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="resume">Resume & Docs</TabsTrigger>
          <TabsTrigger value="feedback">Interview Feedback</TabsTrigger>
          <TabsTrigger value="offer">Offer Details</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <DetailPanel
            title="Candidate Summary"
            items={[
              { label: "Email", value: c.email },
              { label: "Phone", value: c.phone },
              { label: "Source", value: c.source },
              { label: "Current Stage", value: <StatusBadge status={c.stage} /> },
            ]}
          />
        </TabsContent>

        <TabsContent value="resume">
          <Card>
            <CardContent className="p-5 text-xs">
              <p className="font-semibold text-foreground">{c.resumeFileName}</p>
              <p className="mt-1 text-muted-foreground">Stored in tenant-isolated recruitment vault.</p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="feedback">
          {!canReadRestricted ? (
            <PrivacyNoticeBanner message="Confidential interviewer scorecards require recruitment.feedback.read permission." />
          ) : (
            <Card>
              <CardContent className="divide-y divide-border p-5 text-xs">
                {(c.interviewerFeedback ?? []).map((fb, idx) => (
                  <div key={idx} className="py-3 space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold">{fb.interviewerName}</span>
                      <Badge variant="success">{fb.recommendation} · {fb.score}/5.0</Badge>
                    </div>
                    <p className="text-muted-foreground">{fb.notes}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        <TabsContent value="offer">
          {!canReadRestricted ? (
            <div className="flex items-center gap-2 rounded-[var(--radius-md)] border border-border bg-surface p-5 text-xs text-muted-foreground">
              <Lock className="h-4 w-4" />
              <span>Offer compensation details are restricted.</span>
            </div>
          ) : c.offerSummary ? (
            <DetailPanel
              title="Offer Package"
              items={[
                { label: "Compensation", value: c.offerSummary.compensation },
                { label: "Proposed Start", value: formatDate(c.offerSummary.startDate) },
                { label: "Status", value: <StatusBadge status={c.offerSummary.status} /> },
              ]}
            />
          ) : (
            <Card><CardContent className="p-5 text-xs text-muted-foreground">No offer extended yet.</CardContent></Card>
          )}
        </TabsContent>
      </Tabs>
    </ModuleAccessGuard>
  );
}

export function RecruitmentJobDetailView() {
  const params = useParams<{ jobId: string }>();
  const { organization } = useWorkspace();
  const canAccess = useCanAccessModule("recruitment");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "recruitment", `job-${params.jobId}`),
    queryFn: () => apiClient.get<{ job: JobOpeningRecord; candidates: CandidateRecord[] }>(`/api/v1/organizations/${organization.id}/recruitment/jobs/${params.jobId}`),
    enabled: canAccess,
  });
  if (!canAccess) return <ModuleAccessGuard moduleKey="recruitment">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="recruitment">
      <ModuleNavigation moduleKey="recruitment" />
      <PageHeader title={data.job.title} description={`${data.job.department} · ${data.job.location}`} badge={<StatusBadge status={data.job.status} />} />
      <DetailPanel
        title="Requisition Overview"
        items={[
          { label: "Hiring Manager", value: data.job.hiringManager },
          { label: "Employment Type", value: data.job.employmentType },
          { label: "Applicants", value: data.candidates.length },
        ]}
      />
    </ModuleAccessGuard>
  );
}

interface RecruitmentSecondaryItem {
  id: string;
  candidateName?: string;
  name?: string;
  jobTitle: string;
  status?: string;
  stage?: string;
  scheduledAt?: string;
  timezone?: string;
  format?: string;
}

export function RecruitmentSecondaryView({ kind }: { kind: "interviews" | "offers" | "reports" }) {
  const { organization } = useWorkspace();
  const canAccess = useCanAccessModule("recruitment");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "recruitment", kind),
    queryFn: () =>
      apiClient.get<{ items: RecruitmentSecondaryItem[] }>(
        `/api/v1/organizations/${organization.id}/recruitment/${kind === "interviews" ? "interviews" : "candidates"}`
      ),
    enabled: canAccess,
  });
  if (!canAccess) return <ModuleAccessGuard moduleKey="recruitment">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="recruitment">
      <ModuleNavigation moduleKey="recruitment" />
      <PageHeader title={`Recruitment · ${kind.charAt(0).toUpperCase() + kind.slice(1)}`} description={`Timezone: ${organization.timezone}`} />
      <div className="grid gap-4 md:grid-cols-2">
        {data.items.map((item) => (
          <Card key={item.id}>
            <CardContent className="p-5 space-y-1.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{item.candidateName ?? item.name}</span>
                <StatusBadge status={item.status ?? item.stage ?? "pending"} />
              </div>
              <p className="text-muted-foreground">{item.jobTitle}</p>
              {item.scheduledAt && (
                <p className="text-muted-foreground">
                  {formatDateTime(item.scheduledAt, item.timezone)} ({item.format})
                </p>
              )}
            </CardContent>
          </Card>
        ))}
      </div>
    </ModuleAccessGuard>
  );
}
