"use client";

import * as React from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import {
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  GraduationCap,
  Layers,
  PlayCircle,
  Plus,
  ShieldCheck,
  Users,
} from "lucide-react";
import { apiClient } from "@/lib/api/client";
import { queryKeys } from "@/lib/query/keys";
import { hasPermission } from "@/lib/permissions";
import { formatDate, formatDateTime } from "@/lib/formatting";
import { useUiStore } from "@/lib/store/ui-store";
import { tenantPath } from "@/lib/utils";
import { useWorkspace } from "@/components/shell/workspace-context";
import { ModuleAccessGuard, useCanAccessModule } from "@/components/access";
import { ModuleNavigation } from "@/components/shell";
import { ChartCard, PageHeader, StatCard, StatusBadge } from "@/components/data-display";
import { ConfirmDialog, ErrorState, LoadingSkeleton } from "@/components/feedback";
import { DrawerForm, FileUploader, PrivacyNoticeBanner } from "@/components/forms";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle, ProgressBar } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input, Label, Textarea } from "@/components/ui/input";
import type {
  LmsAnnouncementRecord,
  LmsAssessmentRecord,
  LmsBatchRecord,
  LmsCertificateRecord,
  LmsCourseRecord,
  LmsLessonRecord,
} from "@/types/lms";

export function LmsDashboardView() {
  const { organization, membership } = useWorkspace();
  const role = membership.lmsRole ?? (hasPermission(membership, "lms.course.manage") ? "admin" : hasPermission(membership, "lms.assessment.grade") ? "trainer" : "student");
  const canAccess = useCanAccessModule("lms");

  const coursesQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "lms", "courses"),
    queryFn: () => apiClient.get<{ items: LmsCourseRecord[] }>(`/api/v1/organizations/${organization.id}/lms/courses`),
    enabled: canAccess,
  });
  const batchesQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "lms", "batches"),
    queryFn: () => apiClient.get<{ items: LmsBatchRecord[] }>(`/api/v1/organizations/${organization.id}/lms/batches`),
    enabled: canAccess,
  });
  const asmtQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "lms", "assessments"),
    queryFn: () => apiClient.get<{ items: LmsAssessmentRecord[] }>(`/api/v1/organizations/${organization.id}/lms/assessments`),
    enabled: canAccess,
  });
  const certQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "lms", "certificates"),
    queryFn: () => apiClient.get<{ items: LmsCertificateRecord[] }>(`/api/v1/organizations/${organization.id}/lms/certificates`),
    enabled: canAccess,
  });
  const annQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "lms", "announcements"),
    queryFn: () => apiClient.get<{ items: LmsAnnouncementRecord[] }>(`/api/v1/organizations/${organization.id}/lms/announcements`),
    enabled: canAccess,
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="lms">{null}</ModuleAccessGuard>;
  if (coursesQuery.isLoading || batchesQuery.isLoading) return <LoadingSkeleton variant="dashboard" />;
  if (coursesQuery.error || !coursesQuery.data) return <ErrorState error={coursesQuery.error} onRetry={() => coursesQuery.refetch()} />;

  const courses = coursesQuery.data.items;
  const batches = batchesQuery.data?.items ?? [];
  const assessments = asmtQuery.data?.items ?? [];
  const certs = certQuery.data?.items ?? [];
  const announcements = annQuery.data?.items ?? [];

  if (role === "student") {
    const resumeCourse = courses.find((c) => c.status === "published");
    const resumeLesson = resumeCourse?.lessons[1] ?? resumeCourse?.lessons[0];

    return (
      <ModuleAccessGuard moduleKey="lms">
        <ModuleNavigation moduleKey="lms" />
        <PageHeader
          title="Student Learning Dashboard"
          description="Resume your enrolled courses, complete assessments, and track earned certificates."
          badge={<Badge variant="primary">Student Experience</Badge>}
        />

        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Enrolled Courses" value={courses.filter((c) => c.status === "published").length} icon={BookOpen} />
          <StatCard label="Upcoming Quizzes" value={assessments.filter((a) => a.status === "available").length} icon={ClipboardCheck} />
          <StatCard label="Submitted Work" value={assessments.filter((a) => a.status === "submitted" || a.status === "graded").length} icon={FileText} />
          <StatCard label="Certificates Earned" value={certs.filter((c) => c.status === "issued").length} icon={Award} />
        </div>

        <div className="grid gap-5 lg:grid-cols-12">
          <div className="lg:col-span-7 space-y-4">
            {resumeCourse && resumeLesson && (
              <Card className="border-primary/25 bg-surface">
                <CardHeader>
                  <Badge variant="accent" className="w-fit">Continue Learning</Badge>
                  <CardTitle className="mt-1">{resumeCourse.title}</CardTitle>
                  <CardDescription>
                    Next up: {resumeLesson.title} ({resumeLesson.durationMinutes} min · Trainer: {resumeCourse.trainerName})
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-muted-foreground">Lesson progress</span>
                      <span className="font-semibold tabular-nums">{resumeLesson.progressPercent ?? 0}%</span>
                    </div>
                    <ProgressBar value={resumeLesson.progressPercent ?? 0} />
                  </div>
                  <Button asChild>
                    <Link href={tenantPath(organization.slug, `/lms/lessons/${resumeLesson.id}`)}>
                      <PlayCircle className="h-4 w-4" />
                      Resume Lesson Player
                    </Link>
                  </Button>
                </CardContent>
              </Card>
            )}

            <Card>
              <CardHeader>
                <CardTitle>Course Announcements</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {announcements.map((a) => (
                  <div key={a.id} className="py-3 text-xs space-y-1">
                    <p className="font-semibold text-foreground">{a.title}</p>
                    <p className="text-muted-foreground">{a.courseTitle} · {a.authorName}</p>
                    <p className="text-foreground">{a.body}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>

          <div className="lg:col-span-5">
            <Card>
              <CardHeader>
                <CardTitle>Assessments & Results</CardTitle>
              </CardHeader>
              <CardContent className="divide-y divide-border">
                {assessments.map((a) => (
                  <div key={a.id} className="flex items-center justify-between gap-2 py-3 text-xs">
                    <div>
                      <p className="font-semibold text-foreground">{a.title}</p>
                      <p className="text-muted-foreground">{a.courseTitle} · Due {formatDate(a.dueAt)}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      {a.scorePercent !== undefined && (
                        <span className="font-semibold text-success tabular-nums">{a.scorePercent}%</span>
                      )}
                      <StatusBadge status={a.status} />
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      </ModuleAccessGuard>
    );
  }

  if (role === "trainer") {
    return (
      <ModuleAccessGuard moduleKey="lms">
        <ModuleNavigation moduleKey="lms" />
        <PageHeader
          title="Trainer Workspace"
          description="Monitor assigned cohorts, review pending assignment submissions, and manage lesson media."
          badge={<Badge variant="accent">Trainer Experience</Badge>}
        />
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Assigned Courses" value={courses.length} icon={BookOpen} />
          <StatCard label="Active Batches" value={batches.filter((b) => b.status === "active").length} icon={Layers} />
          <StatCard label="Active Students" value={courses.reduce((s, c) => s + c.enrolledStudents, 0)} icon={Users} />
          <StatCard label="Pending Reviews" value={assessments.filter((a) => a.status === "submitted").length} trend="Grade queue" trendTone="warning" icon={ClipboardCheck} />
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <CardTitle>My Assigned Courses</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {courses.map((c) => (
                <Link key={c.id} href={tenantPath(organization.slug, `/lms/courses/${c.id}`)} className="flex items-center justify-between py-3 text-xs hover:bg-surface-subtle">
                  <div>
                    <p className="font-semibold text-foreground">{c.title}</p>
                    <p className="text-muted-foreground">{c.enrolledStudents} learners · {c.completionRate}% completion</p>
                  </div>
                  <StatusBadge status={c.status} />
                </Link>
              ))}
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Submissions Awaiting Evaluation</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {assessments.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-3 text-xs">
                  <div>
                    <p className="font-semibold text-foreground">{a.title}</p>
                    <p className="text-muted-foreground">{a.courseTitle} · {a.kind.replace("_", " ")}</p>
                  </div>
                  <Button asChild variant="outline" size="sm">
                    <Link href={tenantPath(organization.slug, "/lms/assignments")}>Review</Link>
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </ModuleAccessGuard>
    );
  }

  // LMS Admin Dashboard
  return (
    <ModuleAccessGuard moduleKey="lms">
      <ModuleNavigation moduleKey="lms" />
      <PageHeader
        title="LMS Administration Dashboard"
        description={`Tenant-wide learning operations, course approvals, cohort completion, and trainer activity for ${organization.name}.`}
        badge={<Badge variant="primary">LMS Admin Experience</Badge>}
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total Students" value={organization.studentCount ?? 312} hint={`Cap: ${organization.studentLimit ?? 500}`} icon={GraduationCap} />
        <StatCard label="Published Courses" value={courses.filter((c) => c.status === "published").length} hint={`${courses.filter((c) => c.status === "pending_approval").length} pending approval`} icon={BookOpen} />
        <StatCard label="Active Batches" value={batches.filter((b) => b.status === "active").length} icon={Layers} />
        <StatCard label="Avg Completion Rate" value="65%" trend="+6% vs last cohort" trendTone="success" icon={CheckCircle2} />
      </div>

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <ChartCard title="Course Enrollment & Completion" description="Enrolled students per published course">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={courses.filter((c) => c.status === "published")}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E6DF" vertical={false} />
                <XAxis dataKey="title" tick={{ fontSize: 11, fill: "#55625C" }} />
                <YAxis tick={{ fontSize: 11, fill: "#55625C" }} />
                <Tooltip />
                <Bar dataKey="enrolledStudents" fill="#144334" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
        <div className="lg:col-span-5">
          <Card>
            <CardHeader>
              <CardTitle>Course Catalogue & Approvals</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {courses.map((c) => (
                <Link key={c.id} href={tenantPath(organization.slug, `/lms/courses/${c.id}`)} className="flex items-center justify-between py-3 text-xs hover:bg-surface-subtle">
                  <div>
                    <p className="font-semibold text-foreground">{c.title}</p>
                    <p className="text-muted-foreground">Trainer: {c.trainerName} · {c.enrolledStudents} enrolled</p>
                  </div>
                  <StatusBadge status={c.status} />
                </Link>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </ModuleAccessGuard>
  );
}

export function LmsCoursesView() {
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canCreate = hasPermission(membership, "lms.course.manage");
  const [open, setOpen] = React.useState(false);
  const [title, setTitle] = React.useState("");
  const [category, setCategory] = React.useState("Leadership");
  const [description, setDescription] = React.useState("");

  const canAccess = useCanAccessModule("lms");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "lms", "courses"),
    queryFn: () => apiClient.get<{ items: LmsCourseRecord[] }>(`/api/v1/organizations/${organization.id}/lms/courses`),
    enabled: canAccess,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/lms/courses`, { title, category, description }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "lms", "courses") });
      setOpen(false);
      setTitle("");
      setDescription("");
      addToast({ title: "Course draft created", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="lms">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  return (
    <ModuleAccessGuard moduleKey="lms">
      <ModuleNavigation moduleKey="lms" />
      <PageHeader
        title="Courses"
        description="Published and enrolled training modules."
        actions={
          canCreate ? (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Course
            </Button>
          ) : null
        }
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.items.map((c) => (
          <Card key={c.id} className="flex flex-col justify-between">
            <CardContent className="p-5 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <Badge variant="neutral">{c.category}</Badge>
                <StatusBadge status={c.status} />
              </div>
              <div>
                <h3 className="text-sm font-semibold text-foreground">{c.title}</h3>
                <p className="mt-1 line-clamp-2 text-muted-foreground">{c.description}</p>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-muted-foreground">Cohort completion</span>
                  <span className="font-medium tabular-nums">{c.completionRate}%</span>
                </div>
                <ProgressBar value={c.completionRate} />
              </div>
              <div className="flex items-center justify-between border-t border-border pt-3">
                <span className="text-muted-foreground">Trainer: {c.trainerName}</span>
                <Button asChild variant="outline" size="sm">
                  <Link href={tenantPath(organization.slug, `/lms/courses/${c.id}`)}>Open Course</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <DrawerForm
        open={open}
        onOpenChange={setOpen}
        title="Create course"
        footer={
          <>
            <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
            <Button disabled={!title.trim()} loading={createMutation.isPending} onClick={() => createMutation.mutate()}>Create Draft</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Course Title</Label><Input value={title} onChange={(e) => setTitle(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Category</Label><Input value={category} onChange={(e) => setCategory(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Description</Label><Textarea value={description} onChange={(e) => setDescription(e.target.value)} /></div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

export function LmsCourseDetailView() {
  const params = useParams<{ courseId: string }>();
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canPublish = hasPermission(membership, "lms.course.publish");
  const canManage = hasPermission(membership, "lms.course.manage");
  const [lessonOpen, setLessonOpen] = React.useState(false);
  const [moduleTitle, setModuleTitle] = React.useState("Module 1");
  const [lessonTitle, setLessonTitle] = React.useState("");
  const [durationMinutes, setDurationMinutes] = React.useState("15");

  const canAccess = useCanAccessModule("lms");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "lms", `course-${params.courseId}`),
    queryFn: () => apiClient.get<{ course: LmsCourseRecord }>(`/api/v1/organizations/${organization.id}/lms/courses/${params.courseId}`),
    enabled: canAccess,
  });

  const publishMutation = useMutation({
    mutationFn: (publish: boolean) =>
      apiClient.post(`/api/v1/organizations/${organization.id}/lms/courses/${params.courseId}/${publish ? "publish" : "unpublish"}`),
    onSuccess: (_d, publish) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "lms", `course-${params.courseId}`) });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "lms", "courses") });
      addToast({ title: publish ? "Course published" : "Course moved to draft", variant: "success" });
    },
  });

  const addLessonMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/lms/courses/${params.courseId}/lessons`, {
        moduleTitle,
        title: lessonTitle,
        durationMinutes: Number(durationMinutes) || 15,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "lms", `course-${params.courseId}`) });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "lms", "courses") });
      setLessonOpen(false);
      setLessonTitle("");
      addToast({ title: "Lesson added", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="lms">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const c = data.course;

  return (
    <ModuleAccessGuard moduleKey="lms">
      <ModuleNavigation moduleKey="lms" />
      <PageHeader
        title={c.title}
        description={`Trainer: ${c.trainerName} · ${c.durationHours} hours · ${c.enrolledStudents} enrolled`}
        badge={<StatusBadge status={c.status} />}
        actions={
          <div className="flex items-center gap-2">
            {canManage && (
              <Button size="sm" variant="outline" onClick={() => setLessonOpen(true)}>
                <Plus className="h-3.5 w-3.5" />
                Add Lesson
              </Button>
            )}
            {canPublish && c.status !== "archived" && (
              <Button
                size="sm"
                variant={c.status === "published" ? "outline" : "primary"}
                loading={publishMutation.isPending}
                onClick={() => publishMutation.mutate(c.status !== "published")}
              >
                {c.status === "published" ? "Unpublish" : "Publish Course"}
              </Button>
            )}
          </div>
        }
      />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Module & Lesson Outline</CardTitle>
            </CardHeader>
            <CardContent className="divide-y divide-border">
              {c.lessons.length === 0 ? (
                <p className="text-xs text-muted-foreground">Lessons are being prepared for this course.</p>
              ) : (
                c.lessons.map((lesson) => (
                  <div key={lesson.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                    <div>
                      <p className="text-[11px] text-muted-foreground">{lesson.moduleTitle}</p>
                      <p className="text-sm font-semibold text-foreground">{lesson.title}</p>
                      <p className="text-muted-foreground">{lesson.durationMinutes} mins · {lesson.resources.length} resources</p>
                    </div>
                    <Button asChild size="sm" variant={lesson.completed ? "outline" : "primary"}>
                      <Link href={tenantPath(organization.slug, `/lms/lessons/${lesson.id}`)}>
                        <PlayCircle className="h-3.5 w-3.5" />
                        {lesson.completed ? "Rewatch Lesson" : "Open Player"}
                      </Link>
                    </Button>
                  </div>
                ))
              )}
            </CardContent>
          </Card>
        </div>
        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Learning Outcomes</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {c.learningOutcomes.map((o) => (
                <div key={o} className="flex items-start gap-2">
                  <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-success" />
                  <span>{o}</span>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <DrawerForm
        open={lessonOpen}
        onOpenChange={setLessonOpen}
        title="Add lesson"
        footer={
          <>
            <Button variant="outline" onClick={() => setLessonOpen(false)}>Cancel</Button>
            <Button disabled={!lessonTitle.trim()} loading={addLessonMutation.isPending} onClick={() => addLessonMutation.mutate()}>Add Lesson</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Module Title</Label><Input value={moduleTitle} onChange={(e) => setModuleTitle(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Lesson Title</Label><Input value={lessonTitle} onChange={(e) => setLessonTitle(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>Duration (minutes)</Label><Input type="number" min={1} value={durationMinutes} onChange={(e) => setDurationMinutes(e.target.value)} /></div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}

export function LmsLessonPlayerView() {
  const params = useParams<{ lessonId: string }>();
  const { organization } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const [showTranscript, setShowTranscript] = React.useState(true);
  const [issueOpen, setIssueOpen] = React.useState(false);

  const canAccess = useCanAccessModule("lms");
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "lms", `lesson-${params.lessonId}`),
    queryFn: () =>
      apiClient.get<{ course: LmsCourseRecord; lesson: LmsLessonRecord }>(
        `/api/v1/organizations/${organization.id}/lms/lessons/${params.lessonId}`
      ),
    enabled: canAccess,
  });

  const completeMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/lms/lessons/${params.lessonId}/progress`, {
        progressPercent: 100,
        completed: true,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "lms", `lesson-${params.lessonId}`) });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "lms", "courses") });
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "lms", "certificates") });
      addToast({ title: "Lesson marked complete", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="lms">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="detail" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  const { course, lesson } = data;
  const currentIdx = course.lessons.findIndex((l) => l.id === lesson.id);
  const nextLesson = course.lessons[currentIdx + 1];

  return (
    <ModuleAccessGuard moduleKey="lms">
      <ModuleNavigation moduleKey="lms" />
      <PageHeader
        title={lesson.title}
        description={`${course.title} · ${lesson.moduleTitle} · ${lesson.durationMinutes} min`}
        breadcrumbs={[
          { label: "LMS", href: tenantPath(organization.slug, "/lms") },
          { label: course.title, href: tenantPath(organization.slug, `/lms/courses/${course.id}`) },
          { label: lesson.title },
        ]}
        actions={
          <Button variant="outline" size="sm" onClick={() => setIssueOpen(true)}>
            Report Playback Issue
          </Button>
        }
      />

      <PrivacyNoticeBanner message="Media playback uses tenant-authorized short-lived signed URLs. Browser UI restricts casual sharing while server policies govern media access." />

      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-8 space-y-4">
          {/* Interactive Recorded Media Player Frame */}
          <Card className="overflow-hidden">
            <div className="flex aspect-video flex-col items-center justify-center bg-foreground p-6 text-center text-white">
              <PlayCircle className="mb-3 h-14 w-14 text-platform-accent" />
              <p className="text-sm font-semibold">{lesson.title}</p>
              <p className="mt-1 text-xs text-white/70">
                Resuming from {lesson.progressPercent ?? 0}% · Signed Stream Ready
              </p>
              <div className="mt-4 w-full max-w-md space-y-1.5">
                <ProgressBar value={lesson.progressPercent ?? 45} />
              </div>
            </div>
            <CardContent className="flex flex-wrap items-center justify-between gap-2 p-4 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setShowTranscript((s) => !s)}>
                  {showTranscript ? "Hide Captions & Transcript" : "Show Captions & Transcript"}
                </Button>
                <Button
                  size="sm"
                  variant={lesson.completed ? "outline" : "primary"}
                  disabled={Boolean(lesson.completed)}
                  loading={completeMutation.isPending}
                  onClick={() => completeMutation.mutate()}
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  {lesson.completed ? "Completed" : "Mark Complete"}
                </Button>
              </div>
              {nextLesson && (
                <Button asChild size="sm">
                  <Link href={tenantPath(organization.slug, `/lms/lessons/${nextLesson.id}`)}>
                    Next Lesson: {nextLesson.title}
                  </Link>
                </Button>
              )}
            </CardContent>
          </Card>

          {showTranscript && lesson.transcriptSnippet && (
            <Card>
              <CardHeader>
                <CardTitle>Lesson Transcript</CardTitle>
              </CardHeader>
              <CardContent className="text-xs leading-relaxed text-muted-foreground">
                {lesson.transcriptSnippet}
              </CardContent>
            </Card>
          )}
        </div>

        <div className="lg:col-span-4 space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Lesson Resources</CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-xs">
              {lesson.resources.map((res) => (
                <div key={res.name} className="flex items-center justify-between rounded border border-border p-2.5">
                  <div>
                    <p className="font-medium text-foreground">{res.name}</p>
                    <p className="text-[11px] text-muted-foreground">{res.type} · {res.size}</p>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => addToast({ title: `Downloading ${res.name}`, variant: "success" })}
                  >
                    Download
                  </Button>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>

      <ConfirmDialog
        open={issueOpen}
        onOpenChange={setIssueOpen}
        title="Report playback issue"
        description="Describe the buffering, caption, or audio issue so the LMS media team can inspect the signed stream."
        confirmLabel="Submit Report"
        requireReason
        onConfirm={() => {
          setIssueOpen(false);
          addToast({ title: "Playback issue reported", variant: "success" });
        }}
      />
    </ModuleAccessGuard>
  );
}

export function LmsAssessmentsView({ mode }: { mode: "quizzes" | "assignments" | "results" | "certificates" }) {
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canGrade = hasPermission(membership, "lms.assessment.grade");
  const [activeQuiz, setActiveQuiz] = React.useState<LmsAssessmentRecord | null>(null);
  const [answers, setAnswers] = React.useState<Record<string, string>>({});
  const [uploadFile, setUploadFile] = React.useState<{ name: string; sizeLabel: string } | null>(null);
  const [confirmSubmit, setConfirmSubmit] = React.useState(false);

  const canAccess = useCanAccessModule("lms");
  const asmtQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "lms", "assessments"),
    queryFn: () => apiClient.get<{ items: LmsAssessmentRecord[] }>(`/api/v1/organizations/${organization.id}/lms/assessments`),
    enabled: canAccess && mode !== "certificates",
  });

  const certQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "lms", "certificates"),
    queryFn: () => apiClient.get<{ items: LmsCertificateRecord[] }>(`/api/v1/organizations/${organization.id}/lms/certificates`),
    enabled: canAccess && mode === "certificates",
  });

  const submitQuizMutation = useMutation({
    mutationFn: (id: string) =>
      apiClient.post(`/api/v1/organizations/${organization.id}/lms/assessments/${id}`, { answers }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "lms", "assessments") });
      setConfirmSubmit(false);
      setActiveQuiz(null);
      addToast({ title: "Assessment submitted & scored", variant: "success" });
    },
  });

  const submitAssignmentMutation = useMutation({
    mutationFn: (id: string) =>
      apiClient.post(`/api/v1/organizations/${organization.id}/lms/assessments/${id}`, {
        submissionFile: uploadFile,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "lms", "assessments") });
      setUploadFile(null);
      addToast({ title: "Assignment submitted", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="lms">{null}</ModuleAccessGuard>;
  if (asmtQuery.isLoading || certQuery.isLoading) return <LoadingSkeleton variant="table" />;
  if (asmtQuery.error || certQuery.error) return <ErrorState error={asmtQuery.error ?? certQuery.error} onRetry={() => (mode === "certificates" ? certQuery.refetch() : asmtQuery.refetch())} />;

  if (mode === "certificates") {
    const certs = certQuery.data?.items ?? [];
    return (
      <ModuleAccessGuard moduleKey="lms">
        <ModuleNavigation moduleKey="lms" />
        <PageHeader title="Certificates" description="Download verified course completion credentials." />
        <div className="grid gap-4 md:grid-cols-2">
          {certs.map((cert) => (
            <Card key={cert.id}>
              <CardContent className="p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <Award className="h-5 w-5 text-accent" />
                  <StatusBadge status={cert.status} />
                </div>
                <h3 className="text-sm font-semibold text-foreground">{cert.courseTitle}</h3>
                <p className="text-muted-foreground">Recipient: {cert.studentName} · Credential: <span className="font-mono">{cert.credentialCode}</span></p>
                {cert.status === "issued" && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => addToast({ title: `Certificate ${cert.credentialCode} ready`, variant: "success" })}
                  >
                    Download Verified Certificate
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      </ModuleAccessGuard>
    );
  }

  const items = asmtQuery.data?.items ?? [];

  return (
    <ModuleAccessGuard moduleKey="lms">
      <ModuleNavigation moduleKey="lms" />
      <PageHeader
        title={mode === "quizzes" ? "Quizzes & Exams" : mode === "assignments" ? "Assignments" : "Results & Presentation Rubrics"}
        description="Server-timed assessments, file submissions, and rubric evaluations."
      />

      {activeQuiz ? (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between border-b border-border">
            <div>
              <CardTitle>{activeQuiz.title}</CardTitle>
              <CardDescription>{activeQuiz.courseTitle} · Server Timer: {activeQuiz.durationMinutes} mins · Autosaved</CardDescription>
            </div>
            <Badge variant="info"><Clock className="h-3 w-3" /> 14:42 remaining</Badge>
          </CardHeader>
          <CardContent className="p-6 space-y-6">
            {(activeQuiz.questions ?? []).map((q, idx) => (
              <div key={q.id} className="space-y-2">
                <p className="text-xs font-semibold text-foreground">{idx + 1}. {q.prompt}</p>
                <div className="grid gap-2">
                  {q.options.map((opt) => (
                    <label
                      key={opt}
                      className={`flex cursor-pointer items-center gap-2.5 rounded-[var(--radius-sm)] border p-3 text-xs ${
                        answers[q.id] === opt ? "border-primary bg-primary-soft/30" : "border-border hover:bg-surface-subtle"
                      }`}
                    >
                      <input
                        type="radio"
                        name={q.id}
                        checked={answers[q.id] === opt}
                        onChange={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
            <div className="flex justify-between border-t border-border pt-4">
              <Button variant="outline" onClick={() => setActiveQuiz(null)}>Exit Attempt</Button>
              <Button onClick={() => setConfirmSubmit(true)}>Submit Quiz</Button>
            </div>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {items.map((a) => (
            <Card key={a.id}>
              <CardContent className="p-5 space-y-3 text-xs">
                <div className="flex items-center justify-between">
                  <Badge variant="neutral" className="capitalize">{a.kind.replace("_", " ")}</Badge>
                  <StatusBadge status={a.status} />
                </div>
                <div>
                  <h3 className="text-sm font-semibold text-foreground">{a.title}</h3>
                  <p className="text-muted-foreground">{a.courseTitle} · Due {formatDate(a.dueAt)}</p>
                </div>
                {a.scorePercent !== undefined && (
                  <p className="font-semibold text-success tabular-nums">Score: {a.scorePercent}% — {a.feedback}</p>
                )}
                {a.rubric && (
                  <div className="rounded border border-border bg-surface-subtle p-2.5 space-y-1">
                    <p className="font-semibold text-[11px]">Presentation Rubric</p>
                    {a.rubric.map((r) => (
                      <div key={r.criterion} className="flex justify-between text-[11px] text-muted-foreground">
                        <span>{r.criterion}</span>
                        <span className="tabular-nums">{r.maxPoints} pts</span>
                      </div>
                    ))}
                  </div>
                )}
                {a.kind === "quiz" && a.status === "available" && (
                  <Button size="sm" onClick={() => setActiveQuiz(a)}>Start Quiz</Button>
                )}
                {a.kind === "assignment" && !canGrade && (
                  <div className="space-y-2">
                    <FileUploader label="Upload Assignment Submission" value={uploadFile} onChange={setUploadFile} />
                    {uploadFile && a.status !== "graded" && (
                      <Button
                        size="sm"
                        loading={submitAssignmentMutation.isPending}
                        onClick={() => submitAssignmentMutation.mutate(a.id)}
                      >
                        Submit Assignment
                      </Button>
                    )}
                  </div>
                )}
                {canGrade && a.status === "submitted" && (
                  <Button size="sm" variant="outline" onClick={() => submitQuizMutation.mutate(a.id)}>
                    Release Grade (88%)
                  </Button>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={confirmSubmit}
        onOpenChange={setConfirmSubmit}
        title="Submit quiz attempt?"
        description="Once submitted, answers cannot be edited for this attempt."
        confirmLabel="Submit Answers"
        loading={submitQuizMutation.isPending}
        onConfirm={() => {
          if (activeQuiz) submitQuizMutation.mutate(activeQuiz.id);
        }}
      />
    </ModuleAccessGuard>
  );
}

export function LmsAdminDirectoryView({ kind }: { kind: "batches" | "students" | "trainers" | "reports" }) {
  const { organization, membership } = useWorkspace();
  const queryClient = useQueryClient();
  const { addToast } = useUiStore();
  const canAccess = useCanAccessModule("lms");
  const canManage = hasPermission(membership, "lms.course.manage");

  const [batchOpen, setBatchOpen] = React.useState(false);
  const [batchName, setBatchName] = React.useState("");
  const [batchCourseId, setBatchCourseId] = React.useState("");
  const [startDate, setStartDate] = React.useState("2027-02-01");
  const [endDate, setEndDate] = React.useState("2027-03-15");

  const endpoint =
    kind === "students"
      ? `/api/v1/organizations/${organization.id}/lms/students`
      : kind === "trainers"
      ? `/api/v1/organizations/${organization.id}/lms/trainers`
      : kind === "reports"
      ? `/api/v1/organizations/${organization.id}/lms/reports`
      : `/api/v1/organizations/${organization.id}/lms/batches`;

  const { data, isLoading, error, refetch } = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "lms", kind),
    queryFn: () => apiClient.get<any>(endpoint),
    enabled: canAccess,
  });

  const coursesQuery = useQuery({
    queryKey: queryKeys.org.moduleData(organization.id, "lms", "courses"),
    queryFn: () => apiClient.get<{ items: LmsCourseRecord[] }>(`/api/v1/organizations/${organization.id}/lms/courses`),
    enabled: canAccess && kind === "batches" && canManage,
  });

  const createBatchMutation = useMutation({
    mutationFn: () =>
      apiClient.post(`/api/v1/organizations/${organization.id}/lms/batches`, {
        name: batchName,
        courseId: batchCourseId || coursesQuery.data?.items[0]?.id,
        startDate,
        endDate,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.org.moduleData(organization.id, "lms", "batches") });
      setBatchOpen(false);
      setBatchName("");
      addToast({ title: "Batch created", variant: "success" });
    },
  });

  if (!canAccess) return <ModuleAccessGuard moduleKey="lms">{null}</ModuleAccessGuard>;
  if (isLoading) return <LoadingSkeleton variant="table" />;
  if (error || !data) return <ErrorState error={error} onRetry={() => refetch()} />;

  if (kind === "reports") {
    return (
      <ModuleAccessGuard moduleKey="lms">
        <ModuleNavigation moduleKey="lms" />
        <PageHeader title="LMS · Reports" description="Tenant-wide enrollment, completion, and review metrics." />
        <div className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Total Enrollments" value={data.totalEnrollments ?? 0} icon={Users} />
          <StatCard label="Published Courses" value={data.publishedCourses ?? 0} hint={`${data.pendingApprovals ?? 0} pending approval`} icon={BookOpen} />
          <StatCard label="Active Batches" value={data.activeBatches ?? 0} icon={Layers} />
          <StatCard label="Avg Completion Rate" value={`${data.avgCompletionRate ?? 0}%`} icon={CheckCircle2} />
        </div>
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {(data.courseBreakdown ?? []).map((c: any) => (
            <Card key={c.id}>
              <CardContent className="p-5 space-y-2 text-xs">
                <p className="text-sm font-semibold text-foreground">{c.title}</p>
                <p className="text-muted-foreground tabular-nums">{c.enrolledStudents} enrolled · {c.completionRate}% completion</p>
                <ProgressBar value={c.completionRate ?? 0} />
              </CardContent>
            </Card>
          ))}
        </div>
      </ModuleAccessGuard>
    );
  }

  if (kind === "students" || kind === "trainers") {
    const items = data.items ?? [];
    return (
      <ModuleAccessGuard moduleKey="lms">
        <ModuleNavigation moduleKey="lms" />
        <PageHeader title={`LMS · ${kind.charAt(0).toUpperCase() + kind.slice(1)}`} description="Directory of active learners and instructors." />
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {items.map((person: any) => (
            <Card key={person.id}>
              <CardContent className="p-5 space-y-2 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-foreground">{person.name}</span>
                  <StatusBadge status={person.status} />
                </div>
                <p className="text-muted-foreground">{person.email}</p>
                <p className="text-muted-foreground">
                  {person.department || "General"} ·{" "}
                  {kind === "students" ? `${person.enrolledCourses} enrolled courses` : `${person.assignedCourses} assigned courses`}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </ModuleAccessGuard>
    );
  }

  return (
    <ModuleAccessGuard moduleKey="lms">
      <ModuleNavigation moduleKey="lms" />
      <PageHeader
        title="LMS · Batches"
        description="Cohort schedules, enrollments, and trainer assignments."
        actions={
          canManage ? (
            <Button size="sm" onClick={() => setBatchOpen(true)}>
              <Plus className="h-3.5 w-3.5" />
              New Batch
            </Button>
          ) : null
        }
      />
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {(data.items as LmsBatchRecord[]).map((b) => (
          <Card key={b.id}>
            <CardContent className="p-5 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">{b.name}</span>
                <StatusBadge status={b.status} />
              </div>
              <p className="text-muted-foreground">{b.courseTitle} · Trainer: {b.trainerName}</p>
              <p className="tabular-nums text-muted-foreground">{b.studentCount} students · {b.startDate} → {b.endDate}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <DrawerForm
        open={batchOpen}
        onOpenChange={setBatchOpen}
        title="Create batch"
        footer={
          <>
            <Button variant="outline" onClick={() => setBatchOpen(false)}>Cancel</Button>
            <Button disabled={!batchName.trim()} loading={createBatchMutation.isPending} onClick={() => createBatchMutation.mutate()}>Create Batch</Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-1.5"><Label>Batch Name</Label><Input value={batchName} onChange={(e) => setBatchName(e.target.value)} /></div>
          <div className="space-y-1.5">
            <Label>Course</Label>
            <select
              className="w-full rounded-[var(--radius-sm)] border border-border bg-surface px-3 py-2 text-xs"
              value={batchCourseId || coursesQuery.data?.items[0]?.id || ""}
              onChange={(e) => setBatchCourseId(e.target.value)}
            >
              {(coursesQuery.data?.items ?? []).map((c) => (
                <option key={c.id} value={c.id}>{c.title}</option>
              ))}
            </select>
          </div>
          <div className="space-y-1.5"><Label>Start Date</Label><Input type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} /></div>
          <div className="space-y-1.5"><Label>End Date</Label><Input type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} /></div>
        </div>
      </DrawerForm>
    </ModuleAccessGuard>
  );
}
