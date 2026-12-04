# Google Classroom integration setup

## Architecture

- The School Admin Google account creates one Classroom course for each active SchoolOS section.
- Each section maps to exactly one Google Classroom course.
- Teachers connect their own Google account and must use the same email address as their SchoolOS teacher record.
- The school admin sends Google Classroom co-teacher invitations to teachers assigned to subjects in that class.
- Google Drive/Classroom owns assignment and student-submission files. SchoolOS stores encrypted OAuth credentials, course mappings and academic metadata.

## Google Cloud setup

1. Create/select a Google Cloud project owned by the SchoolOS operator.
2. Enable the Google Classroom API.
3. Configure the OAuth consent screen, application name, support email and authorized domains.
4. Create an OAuth 2.0 Web application client.
5. Add the exact backend callback URL from `GOOGLE_OAUTH_REDIRECT_URI` to Authorized redirect URIs.
6. Add the OAuth client ID and secret to the backend hosting environment only. Never expose them in frontend variables.
7. Request the Classroom scopes configured in the backend, including course, roster, coursework, student-submission read, and profile-email access. Google may require OAuth verification before external schools can authorize the application.

## Backend environment

Set these secrets in Render (or the active backend host):

- `GOOGLE_CLIENT_ID`
- `GOOGLE_CLIENT_SECRET`
- `GOOGLE_OAUTH_REDIRECT_URI`
- `GOOGLE_OAUTH_STATE_SECRET` — generate with `openssl rand -hex 32`
- `GOOGLE_TOKEN_ENCRYPTION_KEY` — generate with `openssl rand -base64 32` (must decode to exactly 32 bytes)

Do not commit real credentials. The example values in `.env.example` are placeholders.

## First-time school setup

1. School Admin opens **Google Classroom** in SchoolOS and connects the school's designated Google account.
2. Admin selects **Create missing classrooms**. SchoolOS creates a course for every active class section that has not already been mapped.
3. Admin selects **Invite teachers** on each class. Invitations go to active teachers assigned to that class in SchoolOS.
4. Admin selects **Enroll students** on each course. Active SchoolOS students with email addresses are enrolled; missing emails are reported as skipped.
5. Each teacher connects their own Google account using the email address that received the invitation, then accepts the co-teacher invitation in Google Classroom.
6. A teacher selects one or more sections in **Homework** and publishes the assignment. SchoolOS creates a separate homework record and Classroom assignment in each selected section.

## Current implementation boundary

Implemented in this branch: OAuth connection/disconnection, encrypted token storage, one course per section, teacher co-teacher invitations, active student roster enrollment, multi-section SchoolOS homework assignment, and best-effort publishing to matching Google Classroom courses. SchoolOS stores each assignment's Classroom sync status and link. Teachers can sync student submissions into SchoolOS, review submitted Drive files, save status/marks/feedback, and return numeric marks to Google Classroom when a connected teacher/admin account has permission. Teacher feedback is currently stored in SchoolOS only; it is not posted as a Classroom private comment. School Admins get a live overview of classrooms, connected teachers, published assignments, pending reviews, overdue missing submissions and sync issues. Parent visibility is not included. If Classroom is not configured or publishing fails, the SchoolOS homework record is still saved and remains visible in SchoolOS.

## Operational and privacy notes

- Each tenant is isolated by `schoolId`; course mappings and connections are scoped to the school.
- Tokens are encrypted using AES-256-GCM before database storage.
- A Google connection can be disconnected from the integration screen; local credentials are deleted even if remote revocation fails.
- Schools must use accounts authorized to administer their own Google Classroom courses. Teacher invitations must be accepted by the teacher.
