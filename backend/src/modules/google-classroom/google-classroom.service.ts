import { BadRequestException, Injectable, Logger, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, createHmac, randomBytes, timingSafeEqual } from 'crypto';
import { PrismaService } from '../database/prisma.service';

const GOOGLE_AUTH = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN = 'https://oauth2.googleapis.com/token';
const API = 'https://classroom.googleapis.com/v1';
const SCOPES = [
  'openid', 'email', 'profile',
  'https://www.googleapis.com/auth/classroom.courses',
  'https://www.googleapis.com/auth/classroom.rosters',
  'https://www.googleapis.com/auth/classroom.coursework.students',
  'https://www.googleapis.com/auth/classroom.student-submissions.students.readonly',
  'https://www.googleapis.com/auth/classroom.profile.emails',
];

@Injectable()
export class GoogleClassroomService {
  private readonly logger = new Logger(GoogleClassroomService.name);
  constructor(private readonly prisma: PrismaService, private readonly config: ConfigService) {}

  private required(key: string): string {
    const value = this.config.get<string>(key);
    if (!value) throw new BadRequestException(`Google Classroom integration is not configured: ${key}`);
    return value;
  }

  private encryptionKey(): Buffer {
    const raw = this.required('GOOGLE_TOKEN_ENCRYPTION_KEY');
    const key = Buffer.from(raw, 'base64');
    if (key.length !== 32) throw new BadRequestException('GOOGLE_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key');
    return key;
  }

  private encrypt(value: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
    return [iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), encrypted.toString('base64url')].join('.');
  }

  private decrypt(value: string): string {
    const [iv, tag, data] = value.split('.');
    const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(), Buffer.from(iv, 'base64url'));
    decipher.setAuthTag(Buffer.from(tag, 'base64url'));
    return Buffer.concat([decipher.update(Buffer.from(data, 'base64url')), decipher.final()]).toString('utf8');
  }

  private signState(payload: Record<string, unknown>): string {
    const body = Buffer.from(JSON.stringify({ ...payload, exp: Date.now() + 10 * 60 * 1000 })).toString('base64url');
    const signature = createHmac('sha256', this.required('GOOGLE_OAUTH_STATE_SECRET')).update(body).digest('base64url');
    return body + '.' + signature;
  }

  private verifyState(state: string): any {
    const [body, signature] = String(state || '').split('.');
    if (!body || !signature) throw new UnauthorizedException('Invalid Google OAuth state');
    const expected = createHmac('sha256', this.required('GOOGLE_OAUTH_STATE_SECRET')).update(body).digest();
    const actual = Buffer.from(signature, 'base64url');
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) throw new UnauthorizedException('Invalid Google OAuth state');
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (payload.exp < Date.now()) throw new UnauthorizedException('Google OAuth state expired; please reconnect');
    return payload;
  }

  getAuthorizationUrl(user: any): string {
    if (!['SCHOOL_ADMIN', 'TEACHER'].includes(user.role) || !user.schoolId || !user.id) throw new UnauthorizedException();
    const redirectUri = this.required('GOOGLE_OAUTH_REDIRECT_URI');
    const state = this.signState({ userId: user.id, schoolId: user.schoolId, role: user.role });
    const params = new URLSearchParams({
      client_id: this.required('GOOGLE_CLIENT_ID'), redirect_uri: redirectUri,
      response_type: 'code', scope: SCOPES.join(' '), access_type: 'offline',
      prompt: 'consent', include_granted_scopes: 'true', state,
    });
    return GOOGLE_AUTH + '?' + params.toString();
  }

  async completeAuthorization(code: string, state: string) {
    const payload = this.verifyState(state);
    const tokenResponse = await fetch(GOOGLE_TOKEN, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code, client_id: this.required('GOOGLE_CLIENT_ID'), client_secret: this.required('GOOGLE_CLIENT_SECRET'),
        redirect_uri: this.required('GOOGLE_OAUTH_REDIRECT_URI'), grant_type: 'authorization_code',
      }),
    });
    const tokens: any = await tokenResponse.json();
    if (!tokenResponse.ok || !tokens.access_token) throw new BadRequestException('Google token exchange failed');
    const profileResponse = await fetch('https://www.googleapis.com/oauth2/v2/userinfo', { headers: { authorization: `Bearer ${tokens.access_token}` } });
    const profile: any = await profileResponse.json();
    if (!profileResponse.ok || !profile.email) throw new BadRequestException('Unable to verify Google account email');
    const user = await this.prisma.user.findFirst({ where: { id: payload.userId, schoolId: payload.schoolId, role: payload.role, isActive: true } });
    if (!user) throw new UnauthorizedException('SchoolOS account is no longer active');
    if (payload.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({ where: { schoolId: payload.schoolId, email: { equals: profile.email, mode: 'insensitive' }, deletedAt: null } });
      if (!teacher) throw new UnauthorizedException('This Google email does not match an active teacher record in this school');
    }
    await this.prisma.googleClassroomConnection.upsert({
      where: { schoolId_userId: { schoolId: payload.schoolId, userId: payload.userId } },
      create: { schoolId: payload.schoolId, userId: payload.userId, googleEmail: profile.email, role: payload.role,
        accessToken: this.encrypt(tokens.access_token), refreshToken: tokens.refresh_token ? this.encrypt(tokens.refresh_token) : null,
        tokenExpiresAt: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null, scopes: tokens.scope || '' },
      update: { googleEmail: profile.email, role: payload.role, accessToken: this.encrypt(tokens.access_token),
        ...(tokens.refresh_token ? { refreshToken: this.encrypt(tokens.refresh_token) } : {}),
        tokenExpiresAt: tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null, scopes: tokens.scope || '' },
    });
    const school = await this.prisma.school.findUnique({ where: { id: payload.schoolId }, select: { slug: true } });
    if (!school?.slug) throw new NotFoundException('School workspace could not be found after Google authorization');
    const frontend = this.config.get<string>('FRONTEND_URL') || 'https://schoolos.click';
    const rootDomain = (this.config.get<string>('ROOT_DOMAIN') || 'schoolos.click')
      .trim()
      .toLowerCase()
      .replace(/^\.+|\.+$/g, '');
    const tenantFrontend = frontend.startsWith('http://localhost')
      ? `${frontend.replace(/\/$/, '')}/${school.slug}`
      : `https://${school.slug}.${rootDomain}`;
    return { redirectUrl: `${tenantFrontend}/google-classroom?connected=1` };
  }

  private async accessToken(connection: any): Promise<string> {
    if (connection.tokenExpiresAt && connection.tokenExpiresAt.getTime() > Date.now() + 60_000) return this.decrypt(connection.accessToken);
    if (!connection.refreshToken) throw new UnauthorizedException('Google connection expired; reconnect the account');
    const response = await fetch(GOOGLE_TOKEN, {
      method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: this.required('GOOGLE_CLIENT_ID'), client_secret: this.required('GOOGLE_CLIENT_SECRET'),
        refresh_token: this.decrypt(connection.refreshToken), grant_type: 'refresh_token' }),
    });
    const tokens: any = await response.json();
    if (!response.ok || !tokens.access_token) throw new UnauthorizedException('Google connection expired; reconnect the account');
    await this.prisma.googleClassroomConnection.update({ where: { id: connection.id }, data: {
      accessToken: this.encrypt(tokens.access_token), tokenExpiresAt: new Date(Date.now() + (tokens.expires_in || 3600) * 1000),
    } });
    return tokens.access_token;
  }

  private async google(connection: any, path: string, method = 'GET', body?: any) {
    const token = await this.accessToken(connection);
    const response = await fetch(API + path, { method, headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      ...(body ? { body: JSON.stringify(body) } : {}) });
    const data: any = await response.json().catch(() => ({}));
    if (!response.ok) {
      this.logger.warn(`Google Classroom API ${method} ${path} failed: ${response.status}`);
      throw new BadRequestException(data.error?.message || 'Google Classroom request failed');
    }
    return data;
  }

  private async connection(user: any, requiredRole?: string) {
    const connection = await this.prisma.googleClassroomConnection.findFirst({ where: {
      schoolId: user.schoolId, userId: user.id, ...(requiredRole ? { role: requiredRole } : {}),
    } });
    if (!connection) throw new NotFoundException('Connect your Google account first');
    return connection;
  }

  async getConnectionStatus(user: any) {
    const connection = await this.prisma.googleClassroomConnection.findFirst({ where: { schoolId: user.schoolId, userId: user.id },
      select: { googleEmail: true, role: true, connectedAt: true, updatedAt: true, scopes: true } });
    return { connected: Boolean(connection), connection };
  }

  async disconnect(user: any) {
    const connection = await this.prisma.googleClassroomConnection.findFirst({ where: { schoolId: user.schoolId, userId: user.id } });
    if (!connection) return { disconnected: true };
    try {
      const token = await this.accessToken(connection);
      await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ token }) });
    } catch { /* local credentials are still removed even if remote revocation fails */ }
    await this.prisma.googleClassroomConnection.delete({ where: { id: connection.id } });
    return { disconnected: true };
  }

  async provisionCourses(user: any) {
    const connection = await this.connection(user, 'SCHOOL_ADMIN');
    const sections = await this.prisma.section.findMany({ where: { class: { schoolId: user.schoolId, deletedAt: null }, deletedAt: null },
      include: { class: true }, orderBy: [{ class: { name: 'asc' } }, { name: 'asc' }] });
    const results = [];
    for (const section of sections) {
      const existing = await this.prisma.googleClassroomCourse.findUnique({ where: { sectionId: section.id } });
      if (existing) { results.push({ sectionId: section.id, courseId: existing.googleCourseId, status: 'EXISTS' }); continue; }
      const course = await this.google(connection, '/courses', 'POST', {
        name: `${section.class.name} - Section ${section.name}`, section: section.name,
        ownerId: 'me', courseState: 'ACTIVE',
      });
      const saved = await this.prisma.googleClassroomCourse.create({ data: {
        schoolId: user.schoolId, sectionId: section.id, googleCourseId: course.id, name: course.name,
        sectionName: section.name, alternateLink: course.alternateLink || null,
      } });
      results.push({ sectionId: section.id, courseId: saved.googleCourseId, name: saved.name, status: 'CREATED' });
    }
    return { total: results.length, results };
  }

  async inviteSectionTeachers(user: any, sectionId: string) {
    const adminConnection = await this.connection(user, 'SCHOOL_ADMIN');
    const mapping = await this.prisma.googleClassroomCourse.findFirst({ where: { schoolId: user.schoolId, sectionId },
      include: { section: { include: { class: { include: { subjects: { include: { teacher: true } } } } } } } });
    if (!mapping) throw new NotFoundException('Google Classroom course not created for this section');
    const teachers = await this.prisma.teacher.findMany({ where: { schoolId: user.schoolId, deletedAt: null, isActive: true,
      classSubjects: { some: { classId: mapping.section.classId } } }, select: { id: true, email: true, name: true } });
    const results = [];
    for (const teacher of teachers) {
      try {
        await this.google(adminConnection, '/invitations', 'POST', {
          userId: teacher.email, courseId: mapping.googleCourseId, role: 'TEACHER',
        });
        results.push({ teacherId: teacher.id, email: teacher.email, status: 'INVITED' });
      } catch (error) {
        results.push({ teacherId: teacher.id, email: teacher.email, status: 'FAILED', message: error instanceof Error ? error.message : 'Invite failed' });
      }
    }
    return { courseId: mapping.googleCourseId, results };
  }

  async enrollSectionStudents(user: any, sectionId: string) {
    const adminConnection = await this.connection(user, 'SCHOOL_ADMIN');
    const mapping = await this.prisma.googleClassroomCourse.findFirst({
      where: { schoolId: user.schoolId, sectionId },
      include: { section: { include: { students: { where: { deletedAt: null, isActive: true }, select: { id: true, name: true, email: true } } } } },
    });
    if (!mapping) throw new NotFoundException('Google Classroom course not created for this section');

    const results = [];
    for (const student of mapping.section.students) {
      if (!student.email?.trim()) {
        results.push({ studentId: student.id, name: student.name, status: 'SKIPPED', message: 'Student email is missing' });
        continue;
      }
      try {
        await this.google(adminConnection, `/courses/${mapping.googleCourseId}/students`, 'POST', { userId: student.email });
        results.push({ studentId: student.id, email: student.email, status: 'ENROLLED' });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Enrollment failed';
        results.push({ studentId: student.id, email: student.email, status: /already exists|ALREADY_EXISTS/i.test(message) ? 'ALREADY_ENROLLED' : 'FAILED', message });
      }
    }
    return {
      courseId: mapping.googleCourseId,
      total: results.length,
      enrolled: results.filter((item) => item.status === 'ENROLLED').length,
      skipped: results.filter((item) => item.status === 'SKIPPED').length,
      failed: results.filter((item) => item.status === 'FAILED').length,
      results,
    };
  }

  async publishHomework(user: any, homework: any) {
    const mapping = await this.prisma.googleClassroomCourse.findFirst({
      where: { schoolId: user.schoolId, sectionId: homework.sectionId },
    });
    if (!mapping) {
      return this.prisma.homework.update({ where: { id: homework.id }, data: {
        googleSyncStatus: 'COURSE_NOT_CREATED', googleSyncError: 'School Admin has not created the Google Classroom course for this section',
      } });
    }
    const connection = await this.prisma.googleClassroomConnection.findFirst({
      where: { schoolId: user.schoolId, userId: user.id },
    });
    if (!connection) {
      return this.prisma.homework.update({ where: { id: homework.id }, data: {
        googleSyncStatus: 'NOT_CONNECTED', googleSyncError: 'Connect your Google account to publish this assignment to Classroom',
      } });
    }

    try {
      const due = new Date(homework.dueDate);
      const payload: any = {
        title: homework.title,
        description: homework.description || '',
        workType: 'ASSIGNMENT',
        state: 'PUBLISHED',
        dueDate: { year: due.getUTCFullYear(), month: due.getUTCMonth() + 1, day: due.getUTCDate() },
      };
      if (homework.attachmentUrl) {
        payload.materials = [{ link: { url: homework.attachmentUrl, title: 'Homework attachment' } }];
      }
      const coursework = await this.google(connection, `/courses/${mapping.googleCourseId}/courseWork`, 'POST', payload);
      return this.prisma.homework.update({ where: { id: homework.id }, data: {
        googleCourseWorkId: coursework.id,
        googleClassroomUrl: coursework.alternateLink || mapping.alternateLink || null,
        googleSyncStatus: 'PUBLISHED',
        googleSyncError: null,
      } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Google Classroom publication failed';
      return this.prisma.homework.update({ where: { id: homework.id }, data: {
        googleSyncStatus: 'FAILED', googleSyncError: message.slice(0, 500),
      } });
    }
  }

  async syncHomeworkSubmissions(user: any, homeworkId: string) {
    const homework = await this.prisma.homework.findFirst({ where: { id: homeworkId, schoolId: user.schoolId } });
    if (!homework) throw new NotFoundException('Homework not found');
    if (!homework.googleCourseWorkId) throw new BadRequestException('This homework has not been published to Google Classroom');
    const mapping = await this.prisma.googleClassroomCourse.findFirst({ where: { schoolId: user.schoolId, sectionId: homework.sectionId } });
    if (!mapping) throw new NotFoundException('Google Classroom course mapping not found');
    const connection = await this.connection(user);
    const all: any[] = [];
    let pageToken: string | undefined;
    do {
      const query = new URLSearchParams({ pageSize: '100' });
      if (pageToken) query.set('pageToken', pageToken);
      const page = await this.google(connection, `/courses/${mapping.googleCourseId}/courseWork/${homework.googleCourseWorkId}/studentSubmissions?${query.toString()}`);
      all.push(...(page.studentSubmissions || []));
      pageToken = page.nextPageToken;
    } while (pageToken);

    let synced = 0;
    let unmatched = 0;
    for (const submission of all) {
      try {
        const profile = await this.google(connection, `/userProfiles/${encodeURIComponent(submission.userId)}`);
        const email = profile.emailAddress;
        if (!email) { unmatched++; continue; }
        const student = await this.prisma.student.findFirst({
          where: { schoolId: user.schoolId, sectionId: homework.sectionId, email: { equals: email, mode: 'insensitive' }, deletedAt: null },
          select: { id: true },
        });
        if (!student) { unmatched++; continue; }
        const attachment = submission.assignmentSubmission?.attachments?.find((item: any) => item.driveFile?.alternateLink || item.link?.url);
        const fileUrl = attachment?.driveFile?.alternateLink || attachment?.link?.url || null;
        const status = submission.state === 'RETURNED' ? 'CHECKED' : submission.state === 'TURNED_IN' ? 'SUBMITTED' : 'PENDING';
        const grade = submission.assignedGrade ?? submission.draftGrade;
        await this.prisma.homeworkSubmission.upsert({
          where: { homeworkId_studentId: { homeworkId, studentId: student.id } },
          create: {
            homeworkId, studentId: student.id, fileUrl, googleSubmissionId: submission.id,
            status, ...(grade !== undefined && grade !== null ? { grade: String(grade) } : {}),
          },
          update: {
            fileUrl, googleSubmissionId: submission.id, status,
            ...(grade !== undefined && grade !== null ? { grade: String(grade) } : {}),
          },
        });
        synced++;
      } catch (error) {
        this.logger.warn(`Unable to sync one Classroom submission for homework ${homeworkId}: ${error instanceof Error ? error.message : 'unknown error'}`);
      }
    }
    return { total: all.length, synced, unmatched };
  }

  async updateClassroomSubmissionGrade(user: any, homeworkId: string, googleSubmissionId: string, grade: number) {
    const homework = await this.prisma.homework.findFirst({ where: { id: homeworkId, schoolId: user.schoolId } });
    if (!homework?.googleCourseWorkId) return { synced: false, reason: 'Homework is not published to Google Classroom' };
    const mapping = await this.prisma.googleClassroomCourse.findFirst({ where: { schoolId: user.schoolId, sectionId: homework.sectionId } });
    if (!mapping) return { synced: false, reason: 'Classroom course mapping is missing' };
    const connection = await this.connection(user);
    const submissionPath = `/courses/${mapping.googleCourseId}/courseWork/${homework.googleCourseWorkId}/studentSubmissions/${googleSubmissionId}`;
    await this.google(connection, `${submissionPath}?updateMask=assignedGrade`, 'PATCH', { assignedGrade: grade });
    await this.google(connection, `${submissionPath}:return`, 'POST', {});
    return { synced: true };
  }

  async getOverview(user: any) {
    const [courses, homeworks, teacherConnections] = await Promise.all([
      this.prisma.googleClassroomCourse.findMany({
        where: { schoolId: user.schoolId },
        include: { section: { include: { class: true, students: { where: { deletedAt: null, isActive: true }, select: { id: true } } } } },
        orderBy: { name: 'asc' },
      }),
      this.prisma.homework.findMany({
        where: { schoolId: user.schoolId },
        include: { section: { include: { class: true, students: { where: { deletedAt: null, isActive: true }, select: { id: true } } } }, submissions: { select: { studentId: true, status: true } } },
      }),
      this.prisma.googleClassroomConnection.count({ where: { schoolId: user.schoolId, role: 'TEACHER' } }),
    ]);
    const published = homeworks.filter((item) => item.googleSyncStatus === 'PUBLISHED').length;
    const syncIssues = homeworks.filter((item) => ['FAILED', 'NOT_CONNECTED', 'COURSE_NOT_CREATED'].includes(item.googleSyncStatus || '')).length;
    const allSubmissions = homeworks.flatMap((item) => item.submissions);
    const pendingReview = allSubmissions.filter((item) => item.status === 'SUBMITTED').length;
    const checked = allSubmissions.filter((item) => item.status === 'CHECKED').length;
    const now = Date.now();
    const overdueMissing = homeworks.reduce((total, item) => {
      if (!item.googleCourseWorkId || new Date(item.dueDate).getTime() >= now) return total;
      const submitted = new Set(item.submissions.filter((submission) => submission.status === 'SUBMITTED' || submission.status === 'CHECKED').map((submission) => submission.studentId));
      return total + Math.max(0, item.section.students.length - submitted.size);
    }, 0);
    const courseSummaries = courses.map((course) => {
      const assignments = homeworks.filter((item) => item.sectionId === course.sectionId);
      const missing = assignments.reduce((total, item) => {
        if (!item.googleCourseWorkId) return total;
        const submitted = new Set(item.submissions.map((submission) => submission.studentId));
        return total + Math.max(0, item.section.students.length - submitted.size);
      }, 0);
      return {
        id: course.id, sectionId: course.sectionId, name: course.name, alternateLink: course.alternateLink,
        className: course.section.class.name, sectionName: course.section.name,
        studentCount: course.section.students.length, assignmentCount: assignments.length,
        publishedCount: assignments.filter((item) => item.googleSyncStatus === 'PUBLISHED').length,
        missingSubmissions: missing,
      };
    });
    return {
      totals: {
        courses: courses.length, teachersConnected: teacherConnections,
        assignments: homeworks.length, publishedToClassroom: published, syncIssues,
        submissions: allSubmissions.length, pendingReview, checked, overdueMissing,
      },
      courses: courseSummaries,
    };
  }

  async listCourses(user: any) {
    if (user.role === 'SCHOOL_ADMIN') return this.prisma.googleClassroomCourse.findMany({ where: { schoolId: user.schoolId },
      include: { section: { include: { class: true } } }, orderBy: { name: 'asc' } });
    const teacher = await this.prisma.teacher.findFirst({ where: { schoolId: user.schoolId, email: { equals: user.email, mode: 'insensitive' } } });
    if (!teacher) return [];
    return this.prisma.googleClassroomCourse.findMany({ where: { schoolId: user.schoolId,
      section: { class: { subjects: { some: { teacherId: teacher.id } } } } },
      include: { section: { include: { class: true } } }, orderBy: { name: 'asc' } });
  }
}
