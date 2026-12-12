# 10 — LMS Module: Student, Trainer and Admin

The LMS has three distinct role experiences inside the same tenant and module. The navigation, dashboard widgets and actions must change according to the user's LMS role and permissions.

## LMS Admin dashboard

Overview widgets:
- Total students.
- Active trainers.
- Published courses.
- Active batches.
- Enrollment trend.
- Course completion rate.
- Pending course approvals.
- Assessment activity.
- Recent LMS activity.

Admin navigation:
- Overview.
- Courses.
- Categories.
- Lessons and media.
- Students.
- Trainers.
- Enrollments.
- Batches.
- Assessments.
- Assignments.
- Exams.
- Certificates.
- Announcements.
- Reports.
- LMS settings.

Admin capabilities:
- Create/edit/archive courses.
- Assign trainers.
- Create batches and enrollment rules.
- Enroll or transfer students.
- Configure assessments and certificate rules.
- Review course analytics.
- Manage LMS-specific settings.

## Trainer dashboard

Widgets:
- My assigned courses.
- My batches.
- Active students.
- Upcoming sessions.
- Pending assignment reviews.
- Assessment completion.
- Recent learner activity.

Trainer navigation:
- Overview.
- My Courses.
- Course Builder (only if allowed).
- Lessons.
- Recorded Content.
- Batches.
- Students.
- Quizzes.
- Assignments.
- Presentation Tests.
- Results and Feedback.
- Announcements.

Trainer capabilities:
- Upload or attach recorded learning content through a secure media workflow.
- Organize lessons and learning resources.
- Create quizzes and assignments.
- Create presentation assessment instructions and rubrics.
- Review submissions and provide feedback.
- Monitor learner progress for assigned courses/batches only.

## Student dashboard

Widgets:
- Continue learning.
- Enrolled courses.
- Course progress.
- Upcoming assessments.
- Pending assignments.
- Recent results.
- Certificates earned.
- Announcements.

Student navigation:
- My Learning.
- Course Catalogue (if enabled).
- My Courses.
- Recorded Lessons.
- Quizzes.
- Assignments.
- Presentation Tests.
- Results.
- Certificates.
- Calendar.
- Profile.

Student capabilities:
- View enrolled courses.
- Watch authorized recorded lessons.
- Resume lesson progress.
- Complete quizzes and assignments.
- Submit presentation files/links where enabled.
- View released results and feedback.
- Download certificates when eligible.

## Course experience

Course detail:
- Course title, description and trainer.
- Course progress.
- Module/lesson outline.
- Learning outcomes.
- Enrollment status.
- Announcements.

Lesson player:
- Video/media player.
- Lesson notes and resources.
- Previous/next lesson.
- Progress indicator.
- Resume playback when supported.
- Captions/transcript when provided.
- Report playback issue action.

Video protection note: browser UI cannot guarantee that content is impossible to download or record. Use private storage, short-lived signed playback URLs, tokenized streaming/DRM where appropriate, and backend authorization. Do not claim “download-proof” protection.

## Assessments

Quiz:
- Instructions and attempt rules.
- Start confirmation.
- Timer only when supplied by server.
- Question navigation.
- Autosave status.
- Submit confirmation.
- Submitted, expired and result-pending states.

Assignment:
- Instructions, due date and allowed file types.
- Upload progress.
- Submission receipt.
- Resubmission rules.
- Trainer feedback and grading.

Presentation test:
- Assessment brief.
- Rubric and criteria.
- Submission format.
- Scheduled slot if applicable.
- Trainer evaluation and feedback.

## LMS privacy and scope

- Students see their own enrollments, progress, submissions and released results.
- Trainers see only assigned courses, batches and students.
- LMS Admin access is tenant-scoped and permission-controlled.
- A company with no LMS entitlement cannot access LMS routes.
- Student and trainer accounts may also have employee records, but these identities must be linked safely rather than duplicated without control.
