export interface LmsCourseRecord {
  id: string;
  organizationId: string;
  title: string;
  category: string;
  trainerId: string;
  trainerName: string;
  status: "draft" | "pending_approval" | "published" | "archived";
  enrolledStudents: number;
  completionRate: number;
  durationHours: number;
  description: string;
  learningOutcomes: string[];
  lessons: LmsLessonRecord[];
}

export interface LmsLessonRecord {
  id: string;
  courseId: string;
  organizationId: string;
  moduleTitle: string;
  title: string;
  type: "recorded_video" | "reading" | "lab";
  durationMinutes: number;
  completed?: boolean;
  progressPercent?: number;
  transcriptSnippet?: string;
  resources: { name: string; size: string; type: string }[];
}

export interface LmsBatchRecord {
  id: string;
  organizationId: string;
  name: string;
  courseTitle: string;
  trainerName: string;
  startDate: string;
  endDate: string;
  studentCount: number;
  status: "active" | "upcoming" | "completed";
}

export interface LmsAssessmentRecord {
  id: string;
  organizationId: string;
  courseId: string;
  courseTitle: string;
  title: string;
  kind: "quiz" | "assignment" | "presentation_test";
  dueAt: string;
  durationMinutes?: number;
  status: "available" | "in_progress" | "submitted" | "graded";
  scorePercent?: number;
  feedback?: string;
  questions?: {
    id: string;
    prompt: string;
    options: string[];
  }[];
  rubric?: { criterion: string; maxPoints: number }[];
}

export interface LmsCertificateRecord {
  id: string;
  organizationId: string;
  studentName: string;
  courseTitle: string;
  issuedAt: string;
  credentialCode: string;
  status: "issued" | "pending_eligibility";
}

export interface LmsAnnouncementRecord {
  id: string;
  organizationId: string;
  title: string;
  courseTitle: string;
  authorName: string;
  publishedAt: string;
  body: string;
}
