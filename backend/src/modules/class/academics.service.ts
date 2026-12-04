import { Injectable, NotFoundException, BadRequestException, ForbiddenException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { GoogleClassroomService } from '../google-classroom/google-classroom.service';

@Injectable()
export class AcademicsService {
  constructor(private readonly prisma: PrismaService, private readonly googleClassroom: GoogleClassroomService) {}

  async getHomeworkSections(schoolId: string, user: any, subjectId?: string) {
    const where: any = { class: { schoolId }, deletedAt: null };
    let eligibleClassIds: string[] | undefined;
    if (user?.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { schoolId, email: { equals: user.email, mode: 'insensitive' }, deletedAt: null, isActive: true },
        select: { id: true },
      });
      if (!teacher) throw new NotFoundException('Teacher profile not found');
      const assignments = await this.prisma.classSubject.findMany({
        where: { teacherId: teacher.id, ...(subjectId ? { subjectId } : {}) },
        select: { classId: true },
      });
      eligibleClassIds = [...new Set(assignments.map((item) => item.classId))];
    } else if (subjectId) {
      const assignments = await this.prisma.classSubject.findMany({
        where: { subjectId, teacherId: { not: null }, class: { schoolId } },
        select: { classId: true },
      });
      eligibleClassIds = [...new Set(assignments.map((item) => item.classId))];
    }
    if (eligibleClassIds) where.classId = { in: eligibleClassIds };
    return this.prisma.section.findMany({
      where, include: { class: { select: { id: true, name: true } } },
      orderBy: [{ class: { name: 'asc' } }, { name: 'asc' }],
    });
  }

  async getHomework(schoolId: string, user?: any) {
    const where: any = { schoolId };
    let studentId: string | undefined;
    if (user?.role === 'STUDENT') {
      const student = await this.prisma.student.findFirst({
        where: { schoolId, email: user.email, deletedAt: null },
        select: { id: true, sectionId: true },
      });
      if (!student?.sectionId) return [];
      where.sectionId = student.sectionId;
      studentId = student.id;
    } else if (user?.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { schoolId, email: user.email, deletedAt: null, isActive: true },
        select: { id: true },
      });
      if (!teacher) throw new NotFoundException('Teacher profile not found');
      where.teacherId = teacher.id;
    }
    return this.prisma.homework.findMany({
      where,
      include: {
        section: { include: { class: true } },
        subject: true,
        teacher: true,
        submissions: {
          ...(studentId ? { where: { studentId } } : {}),
          include: { student: { select: { id: true, name: true, rollNo: true } } },
          orderBy: { submittedAt: 'desc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createHomework(schoolId: string, teacherEmail: string | null, data: any, creatorUser?: any) {
    if (!data.title?.trim() || !data.dueDate) throw new BadRequestException('Title and due date are required');
    const sectionIds: string[] = Array.isArray(data.sectionIds) && data.sectionIds.length
      ? Array.from(new Set<string>((data.sectionIds as unknown[]).map((id) => String(id).trim()).filter((id) => id.length > 0)))
      : data.sectionId ? [String(data.sectionId)] : [];
    if (!sectionIds.length || !data.subjectId) throw new BadRequestException('At least one section and a subject are required');
    const dueDate = new Date(data.dueDate);
    if (Number.isNaN(dueDate.getTime())) throw new BadRequestException('Invalid due date');

    const sections = await this.prisma.section.findMany({
      where: { id: { in: sectionIds }, class: { schoolId }, deletedAt: null },
      include: { class: true },
    });
    if (sections.length !== sectionIds.length) throw new NotFoundException('One or more selected sections were not found in this school');
    const subject = await this.prisma.subject.findFirst({ where: { id: data.subjectId, schoolId, deletedAt: null } });
    if (!subject) throw new NotFoundException('Subject not found');

    let selectedTeacherId: string | undefined = data.teacherId ? String(data.teacherId) : undefined;
    if (teacherEmail) {
      const teacher = await this.prisma.teacher.findFirst({ where: { schoolId, email: { equals: teacherEmail, mode: 'insensitive' }, deletedAt: null, isActive: true } });
      if (!teacher) throw new NotFoundException('Teacher profile not found');
      selectedTeacherId = teacher.id;
    }

    const assignments = await this.prisma.classSubject.findMany({
      where: {
        classId: { in: sections.map((section) => section.classId) },
        subjectId: data.subjectId,
        ...(selectedTeacherId ? { teacherId: selectedTeacherId } : { teacherId: { not: null } }),
      },
      select: { classId: true, teacherId: true },
    });
    const teacherByClass = new Map(assignments.filter((item) => item.teacherId).map((item) => [item.classId, item.teacherId as string]));
    const unassigned = sections.filter((section) => !teacherByClass.has(section.classId));
    if (unassigned.length) {
      throw new ForbiddenException(`No eligible teacher is assigned to this subject for: ${unassigned.map((section) => `${section.class.name} - ${section.name}`).join(', ')}`);
    }

    const teacherIds = [...new Set([...teacherByClass.values()])];
    const activeTeachers = await this.prisma.teacher.findMany({
      where: { id: { in: teacherIds }, schoolId, deletedAt: null, isActive: true },
      select: { id: true },
    });
    const activeTeacherIds = new Set(activeTeachers.map((teacher) => teacher.id));
    const inactiveSections = sections.filter((section) => !activeTeacherIds.has(teacherByClass.get(section.classId)!));
    if (inactiveSections.length) throw new ForbiddenException('The assigned teacher for one or more selected classes is inactive');

    const created = await this.prisma.$transaction(sections.map((section) => this.prisma.homework.create({ data: {
      title: data.title.trim(), description: data.description?.trim() || '', dueDate,
      attachmentUrl: data.attachmentUrl || null, schoolId, sectionId: section.id,
      subjectId: data.subjectId, teacherId: teacherByClass.get(section.classId)!,
    }, include: { section: { include: { class: true } }, subject: true, teacher: { select: { id: true, name: true } } } })));

    const synced = creatorUser
      ? await Promise.all(created.map((homework) => this.googleClassroom.publishHomework(creatorUser, homework)))
      : created;
    return { createdCount: synced.length, homework: synced };
  }

  async syncHomeworkSubmissions(id: string, schoolId: string, user: any) {
    const homework = await this.prisma.homework.findFirst({ where: { id, schoolId } });
    if (!homework) throw new NotFoundException('Homework not found');
    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({ where: { schoolId, email: { equals: user.email, mode: 'insensitive' }, deletedAt: null, isActive: true }, select: { id: true } });
      if (!teacher || homework.teacherId !== teacher.id) throw new ForbiddenException('You can only sync submissions for your own homework');
    }
    return this.googleClassroom.syncHomeworkSubmissions(user, id);
  }

  async saveHomeworkSubmissions(id: string, schoolId: string, user: any, data: any) {
    const homework = await this.prisma.homework.findFirst({ where: { id, schoolId } });
    if (!homework) throw new NotFoundException('Homework not found');
    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({ where: { schoolId, email: { equals: user.email, mode: 'insensitive' }, deletedAt: null, isActive: true }, select: { id: true } });
      if (!teacher || homework.teacherId !== teacher.id) throw new ForbiddenException('You can only evaluate your own homework');
    }
    if (!Array.isArray(data.submissions)) throw new BadRequestException('Submissions must be an array');
    const studentIds = [...new Set<string>(data.submissions.map((item: any) => String(item.studentId || '')).filter((id: string) => id.length > 0))];
    const students = await this.prisma.student.findMany({ where: { id: { in: studentIds }, schoolId, sectionId: homework.sectionId, deletedAt: null }, select: { id: true } });
    const validIds = new Set(students.map((student) => student.id));
    if (validIds.size !== studentIds.length) throw new BadRequestException('One or more students do not belong to this homework section');

    let googleSynced = 0;
    let googleSyncFailed = 0;
    for (const item of data.submissions) {
      const studentId = String(item.studentId);
      const status = ['PENDING', 'SUBMITTED', 'CHECKED'].includes(item.status) ? item.status : 'PENDING';
      const grade = item.grade === null || item.grade === undefined || String(item.grade).trim() === '' ? null : String(item.grade).trim();
      const feedback = item.feedback === null || item.feedback === undefined ? null : String(item.feedback).trim();
      const saved = await this.prisma.homeworkSubmission.upsert({
        where: { homeworkId_studentId: { homeworkId: id, studentId } },
        create: { homeworkId: id, studentId, status, grade, feedback },
        update: { status, grade, feedback },
        select: { googleSubmissionId: true },
      });
      if (saved.googleSubmissionId && grade && /^\d+(\.\d+)?$/.test(grade)) {
        try {
          const result = await this.googleClassroom.updateClassroomSubmissionGrade(user, id, saved.googleSubmissionId, Number(grade));
          if (result.synced) googleSynced++;
        } catch {
          googleSyncFailed++;
        }
      }
    }
    return { saved: data.submissions.length, googleSynced, googleSyncFailed };
  }

  async deleteHomework(id: string, schoolId: string, teacherEmail?: string) {
    const homework = await this.prisma.homework.findFirst({ where: { id, schoolId } });
    if (!homework) throw new NotFoundException('Homework not found');
    if (teacherEmail) {
      const teacher = await this.prisma.teacher.findFirst({
        where: { schoolId, email: teacherEmail, deletedAt: null, isActive: true },
        select: { id: true },
      });
      if (!teacher) throw new NotFoundException('Teacher profile not found');
      if (homework.teacherId !== teacher.id) {
        throw new ForbiddenException('You can only delete homework assigned by you');
      }
    }
    return this.prisma.homework.delete({ where: { id } });
  }

  async getTimetables(schoolId: string, user?: any) {
    const where: any = { section: { class: { schoolId } } };
    if (user?.role === 'STUDENT') {
      const student = await this.prisma.student.findFirst({ where: { schoolId, email: user.email, deletedAt: null }, select: { sectionId: true } });
      if (!student?.sectionId) return [];
      where.sectionId = student.sectionId;
    } else if (user?.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { schoolId, email: user.email, deletedAt: null, isActive: true },
        select: { id: true },
      });
      if (!teacher) throw new NotFoundException('Teacher profile not found');
      where.teacherId = teacher.id;
    }
    return this.prisma.timetable.findMany({
      where,
      include: {
        section: { include: { class: true } },
        subject: true,
        teacher: { select: { id: true, name: true, employeeNo: true, email: true } },
      },
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  async createTimetable(schoolId: string, data: any) {
    const dayOfWeek = Number(data.dayOfWeek);
    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) throw new BadRequestException('Day of week must be between 0 and 6');
    if (!data.startTime || !data.endTime || !data.sectionId || !data.subjectId || !data.teacherId) {
      throw new BadRequestException('Section, subject, teacher, start time, and end time are required');
    }
    if (data.startTime >= data.endTime) throw new BadRequestException('End time must be after start time');

    const [section, subject, teacher] = await Promise.all([
      this.prisma.section.findFirst({ where: { id: data.sectionId, class: { schoolId }, deletedAt: null }, include: { class: true } }),
      this.prisma.subject.findFirst({ where: { id: data.subjectId, schoolId, deletedAt: null } }),
      this.prisma.teacher.findFirst({ where: { id: data.teacherId, schoolId, deletedAt: null } }),
    ]);
    if (!section) throw new NotFoundException('Section not found');
    if (!subject) throw new NotFoundException('Subject not found');
    if (!teacher) throw new NotFoundException('Teacher not found');

    // Automatically sync/upsert teacher assignment on classSubject
    await this.prisma.classSubject.upsert({
      where: { classId_subjectId: { classId: section.classId, subjectId: data.subjectId } },
      create: { classId: section.classId, subjectId: data.subjectId, teacherId: data.teacherId },
      update: { teacherId: data.teacherId },
    });

    // 1. Conflict Check: Section duplicate period
    const sectionConflict = await this.prisma.timetable.findFirst({
      where: {
        sectionId: data.sectionId,
        dayOfWeek,
        startTime: { lt: data.endTime },
        endTime: { gt: data.startTime },
      },
      include: { subject: true },
    });
    if (sectionConflict) {
      throw new BadRequestException(`Schedule Conflict: Section already has "${sectionConflict.subject.name}" period from ${sectionConflict.startTime} to ${sectionConflict.endTime} on this day.`);
    }

    // 2. Conflict Check: Teacher double-booking
    const teacherConflict = await this.prisma.timetable.findFirst({
      where: {
        teacherId: data.teacherId,
        dayOfWeek,
        startTime: { lt: data.endTime },
        endTime: { gt: data.startTime },
      },
      include: { section: { include: { class: true } }, subject: true },
    });
    if (teacherConflict) {
      throw new BadRequestException(`Teacher Conflict: ${teacher.name} is already assigned to ${teacherConflict.section.class.name} (${teacherConflict.section.name}) for "${teacherConflict.subject.name}" from ${teacherConflict.startTime} to ${teacherConflict.endTime}.`);
    }

    // 3. Conflict Check: Room collision
    const room = data.room?.trim() || null;
    if (room) {
      const roomConflict = await this.prisma.timetable.findFirst({
        where: {
          room,
          section: { class: { schoolId } },
          dayOfWeek,
          startTime: { lt: data.endTime },
          endTime: { gt: data.startTime },
        },
        include: { section: { include: { class: true } }, subject: true },
      });
      if (roomConflict) {
        throw new BadRequestException(`Room Conflict: Room "${room}" is occupied by ${roomConflict.section.class.name} (${roomConflict.section.name}) from ${roomConflict.startTime} to ${roomConflict.endTime}.`);
      }
    }

    return this.prisma.timetable.create({
      data: {
        dayOfWeek,
        startTime: data.startTime,
        endTime: data.endTime,
        room,
        sectionId: data.sectionId,
        subjectId: data.subjectId,
        teacherId: data.teacherId,
      },
      include: {
        section: { include: { class: true } },
        subject: true,
        teacher: { select: { id: true, name: true, employeeNo: true } },
      },
    });
  }

  async updateTimetable(id: string, schoolId: string, data: any) {
    const timetable = await this.prisma.timetable.findFirst({
      where: { id, section: { class: { schoolId } } },
      include: { section: { include: { class: true } } },
    });
    if (!timetable) throw new NotFoundException('Timetable entry not found');

    const dayOfWeek = data.dayOfWeek !== undefined ? Number(data.dayOfWeek) : timetable.dayOfWeek;
    const startTime = data.startTime || timetable.startTime;
    const endTime = data.endTime || timetable.endTime;
    const sectionId = data.sectionId || timetable.sectionId;
    const subjectId = data.subjectId || timetable.subjectId;
    const teacherId = data.teacherId || timetable.teacherId;
    const room = data.room !== undefined ? (data.room?.trim() || null) : timetable.room;

    if (startTime >= endTime) throw new BadRequestException('End time must be after start time');

    // Section Conflict Check
    const sectionConflict = await this.prisma.timetable.findFirst({
      where: {
        id: { not: id },
        sectionId,
        dayOfWeek,
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
      include: { subject: true },
    });
    if (sectionConflict) {
      throw new BadRequestException(`Schedule Conflict: Section already has "${sectionConflict.subject.name}" from ${sectionConflict.startTime} to ${sectionConflict.endTime}.`);
    }

    // Teacher Conflict Check
    const teacherConflict = await this.prisma.timetable.findFirst({
      where: {
        id: { not: id },
        teacherId,
        dayOfWeek,
        startTime: { lt: endTime },
        endTime: { gt: startTime },
      },
      include: { section: { include: { class: true } }, subject: true, teacher: true },
    });
    if (teacherConflict) {
      throw new BadRequestException(`Teacher Conflict: ${teacherConflict.teacher.name} is already assigned to ${teacherConflict.section.class.name} (${teacherConflict.section.name}) from ${teacherConflict.startTime} to ${teacherConflict.endTime}.`);
    }

    // Room Conflict Check
    if (room) {
      const roomConflict = await this.prisma.timetable.findFirst({
        where: {
          id: { not: id },
          room,
          section: { class: { schoolId } },
          dayOfWeek,
          startTime: { lt: endTime },
          endTime: { gt: startTime },
        },
        include: { section: { include: { class: true } }, subject: true },
      });
      if (roomConflict) {
        throw new BadRequestException(`Room Conflict: Room "${room}" is occupied from ${roomConflict.startTime} to ${roomConflict.endTime}.`);
      }
    }

    return this.prisma.timetable.update({
      where: { id },
      data: { dayOfWeek, startTime, endTime, sectionId, subjectId, teacherId, room },
      include: {
        section: { include: { class: true } },
        subject: true,
        teacher: { select: { id: true, name: true, employeeNo: true } },
      },
    });
  }

  async autoGenerateTimetable(schoolId: string, data: any) {
    const startTimeStr = String(data?.startTime || '08:00').trim();
    const periodDuration = Math.max(15, Math.min(180, Number(data?.periodDuration || 40)));
    const periodsPerDay = Math.max(1, Math.min(12, Number(data?.periodsPerDay || 6)));
    const breakAfterPeriod = Math.max(0, Number(data?.breakAfterPeriod || 0));
    const breakDuration = Math.max(0, Math.min(120, Number(data?.breakDuration || 20)));
    const clearExisting = data?.clearExisting !== false;
    const days: number[] = Array.isArray(data?.days) && data.days.length
      ? data.days.map((d: any) => Number(d)).filter((d: number) => Number.isInteger(d) && d >= 0 && d <= 6)
      : [1, 2, 3, 4, 5, 6];

    const [startH, startM] = startTimeStr.split(':').map((v) => Number(v));
    if (Number.isNaN(startH) || Number.isNaN(startM)) {
      throw new BadRequestException('Invalid startTime format (expected HH:MM)');
    }

    const fmtTime = (totalMins: number) => {
      const h = Math.floor(totalMins / 60) % 24;
      const m = totalMins % 60;
      return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
    };

    // Build daily period time slots with break gap
    const slotsPerDay: { period: number; startTime: string; endTime: string }[] = [];
    let currentMin = startH * 60 + startM;
    for (let p = 1; p <= periodsPerDay; p++) {
      const sTime = fmtTime(currentMin);
      currentMin += periodDuration;
      const eTime = fmtTime(currentMin);
      slotsPerDay.push({ period: p, startTime: sTime, endTime: eTime });
      if (breakAfterPeriod > 0 && p === breakAfterPeriod && breakDuration > 0) {
        currentMin += breakDuration;
      }
    }

    const sectionWhere: any = {
      deletedAt: null,
      class: { schoolId, deletedAt: null },
    };
    if (Array.isArray(data?.sectionIds) && data.sectionIds.length > 0) {
      sectionWhere.id = { in: data.sectionIds };
    }

    const [sections, classSubjects, allTeachers] = await Promise.all([
      this.prisma.section.findMany({
        where: sectionWhere,
        include: { class: { select: { id: true, name: true } } },
        orderBy: [{ class: { name: 'asc' } }, { name: 'asc' }],
      }),
      this.prisma.classSubject.findMany({
        where: { class: { schoolId, deletedAt: null }, subject: { deletedAt: null } },
        include: { subject: { select: { id: true, name: true } } },
      }),
      this.prisma.teacher.findMany({
        where: { schoolId, deletedAt: null, isActive: true },
        select: { id: true, name: true },
      }),
    ]);

    if (sections.length === 0) {
      throw new BadRequestException('No active sections found to generate timetable');
    }
    if (allTeachers.length === 0) {
      throw new BadRequestException('No active teachers found in this school');
    }

    const subjectsByClass = new Map<string, any[]>();
    for (const cs of classSubjects) {
      const list = subjectsByClass.get(cs.classId) || [];
      list.push(cs);
      subjectsByClass.set(cs.classId, list);
    }

    if (clearExisting) {
      await this.prisma.timetable.deleteMany({
        where: { sectionId: { in: sections.map((s) => s.id) } },
      });
    }

    const recordsToCreate: any[] = [];
    const skippedSections: string[] = [];

    for (const dayOfWeek of days) {
      // Track teacher busy state per period index on this day to prevent double-booking
      const busyTeachersBySlot: Map<number, Set<string>> = new Map();

      sections.forEach((sec, secIdx) => {
        const classSubs = subjectsByClass.get(sec.classId) || [];
        if (classSubs.length === 0) {
          const label = `${sec.class?.name || ''} ${sec.name}`.trim();
          if (!skippedSections.includes(label)) skippedSections.push(label);
          return;
        }

        // Rotate subjects per day & section for balanced schedule
        const offset = (dayOfWeek + secIdx) % classSubs.length;
        const rotatedSubs = [...classSubs.slice(offset), ...classSubs.slice(0, offset)];

        slotsPerDay.forEach((slot, slotIdx) => {
          if (!busyTeachersBySlot.has(slotIdx)) busyTeachersBySlot.set(slotIdx, new Set());
          const busySet = busyTeachersBySlot.get(slotIdx)!;

          // Pick a subject whose teacher is free in this period slot
          let chosenSub = rotatedSubs[slotIdx % rotatedSubs.length];
          let chosenTeacherId = chosenSub.teacherId || sec.teacherId || allTeachers[0].id;

          const freeSub = rotatedSubs.find((sub, idx) => {
            const candidate = rotatedSubs[(slotIdx + idx) % rotatedSubs.length];
            const tid = candidate.teacherId || sec.teacherId || allTeachers[0].id;
            return !busySet.has(tid);
          });

          if (freeSub) {
            chosenSub = freeSub;
            chosenTeacherId = freeSub.teacherId || sec.teacherId || allTeachers[0].id;
          } else {
            // If subject's assigned teacher is busy, pick an available fallback teacher if no conflict
            const freeTeacher = allTeachers.find((t) => !busySet.has(t.id));
            if (freeTeacher && !chosenSub.teacherId) {
              chosenTeacherId = freeTeacher.id;
            }
          }

          busySet.add(chosenTeacherId);

          recordsToCreate.push({
            dayOfWeek,
            startTime: slot.startTime,
            endTime: slot.endTime,
            room: sec.name ? `Room ${sec.name}` : null,
            sectionId: sec.id,
            subjectId: chosenSub.subjectId,
            teacherId: chosenTeacherId,
          });
        });
      });
    }

    if (recordsToCreate.length > 0) {
      await this.prisma.timetable.createMany({ data: recordsToCreate });
    }

    return {
      success: true,
      createdCount: recordsToCreate.length,
      sectionsCount: sections.length - skippedSections.length,
      skippedSections,
      slotsPerDay,
    };
  }

  async deleteTimetable(id: string, schoolId: string) {
    const timetable = await this.prisma.timetable.findFirst({ where: { id, section: { class: { schoolId } } } });
    if (!timetable) throw new NotFoundException('Timetable entry not found');
    return this.prisma.timetable.delete({ where: { id } });
  }

  async getAnnouncements(schoolId: string, user?: any) {
    const now = new Date();
    const announcements = await this.prisma.announcement.findMany({ where: { schoolId, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }, orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }] });
    if (!user?.role || user.role === 'SCHOOL_ADMIN') return announcements;
    return announcements.filter((a) => { const targets = String(a.targetRoles || 'ALL').split(',').map((v) => v.trim().toUpperCase()); return targets.includes('ALL') || targets.includes(user.role); });
  }

  async createAnnouncement(schoolId: string, data: any) {
    if (!data.title?.trim() || !data.content?.trim()) throw new BadRequestException('Title and content are required');
    const expiresAt = data.expiresAt ? new Date(data.expiresAt) : null;
    if (expiresAt && Number.isNaN(expiresAt.getTime())) throw new BadRequestException('Invalid expiry date');
    return this.prisma.announcement.create({ data: { title: data.title.trim(), content: data.content.trim(), targetRoles: data.targetRoles ? String(data.targetRoles) : 'ALL', isPinned: Boolean(data.isPinned), expiresAt, schoolId } });
  }

  async deleteAnnouncement(id: string, schoolId: string) {
    const announcement = await this.prisma.announcement.findFirst({ where: { id, schoolId } });
    if (!announcement) throw new NotFoundException('Announcement not found');
    return this.prisma.announcement.delete({ where: { id } });
  }

  async getBooks(schoolId: string) {
    return this.prisma.book.findMany({ where: { schoolId, deletedAt: null }, orderBy: { title: 'asc' } });
  }

  async getBookIssues(schoolId: string, user?: any) {
    const where: any = { book: { schoolId } };
    if (user?.role === 'STUDENT') {
      const student = await this.prisma.student.findFirst({ where: { schoolId, email: user.email, deletedAt: null }, select: { id: true } });
      if (!student) return [];
      where.studentId = student.id;
    }
    return this.prisma.bookIssue.findMany({ where, include: { book: true, student: true }, orderBy: { issueDate: 'desc' } });
  }

  async createBook(schoolId: string, data: any) {
    const title = String(data.title || '').trim();
    const author = String(data.author || '').trim();
    const copies = Number(data.copies);
    if (!title || !author) throw new BadRequestException('Book title and author are required');
    if (!Number.isInteger(copies) || copies < 1) throw new BadRequestException('Copies must be at least 1');
    const isbn = data.isbn ? String(data.isbn).trim() : null;
    if (isbn) {
      const existing = await this.prisma.book.findUnique({ where: { isbn }, select: { id: true, deletedAt: true } });
      if (existing && !existing.deletedAt) throw new BadRequestException('ISBN already exists');
    }
    return this.prisma.book.create({ data: { schoolId, title, author, isbn, publisher: data.publisher?.trim() || null, category: data.category?.trim() || null, edition: data.edition?.trim() || null, copies, available: copies, coverUrl: data.coverUrl || null } });
  }

  async issueBook(schoolId: string, data: any) {
    if (!data.bookId || !data.studentId || !data.dueDate) throw new BadRequestException('Book, student and due date are required');
    const dueDate = new Date(data.dueDate);
    if (Number.isNaN(dueDate.getTime())) throw new BadRequestException('Invalid due date');
    if (dueDate.getTime() <= Date.now()) throw new BadRequestException('Due date must be in the future');
    return this.prisma.$transaction(async (tx) => {
      const book = await tx.book.findFirst({ where: { id: data.bookId, schoolId, deletedAt: null } });
      if (!book) throw new NotFoundException('Book not found');
      if (book.available < 1) throw new BadRequestException('No available copies');
      const student = await tx.student.findFirst({ where: { id: data.studentId, schoolId, deletedAt: null }, select: { id: true } });
      if (!student) throw new NotFoundException('Student not found');
      const activeIssue = await tx.bookIssue.findFirst({ where: { bookId: book.id, studentId: student.id, returnDate: null } });
      if (activeIssue) throw new BadRequestException('This student already has this book issued');
      const issue = await tx.bookIssue.create({ data: { bookId: book.id, studentId: student.id, dueDate, remarks: data.remarks?.trim() || null } });
      await tx.book.update({ where: { id: book.id }, data: { available: { decrement: 1 } } });
      return issue;
    });
  }

  async returnBook(schoolId: string, issueId: string, data: any = {}) {
    return this.prisma.$transaction(async (tx) => {
      const issue = await tx.bookIssue.findFirst({ where: { id: issueId, book: { schoolId }, returnDate: null }, include: { book: true } });
      if (!issue) throw new NotFoundException('Active book issue not found');
      const returnDate = data.returnDate ? new Date(data.returnDate) : new Date();
      if (Number.isNaN(returnDate.getTime())) throw new BadRequestException('Invalid return date');
      if (returnDate.getTime() < issue.issueDate.getTime()) throw new BadRequestException('Return date cannot be before issue date');
      const fine = data.fine === undefined || data.fine === '' ? 0 : Number(data.fine);
      if (!Number.isFinite(fine) || fine < 0) throw new BadRequestException('Fine must be zero or greater');
      const updated = await tx.bookIssue.update({ where: { id: issue.id }, data: { returnDate, fine, remarks: data.remarks?.trim() || issue.remarks } });
      await tx.book.update({ where: { id: issue.bookId }, data: { available: { increment: 1 } } });
      return updated;
    });
  }

  async deleteBook(id: string, schoolId: string) {
    const book = await this.prisma.book.findFirst({ where: { id, schoolId, deletedAt: null } });
    if (!book) throw new NotFoundException('Book not found');
    const active = await this.prisma.bookIssue.count({ where: { bookId: id, returnDate: null } });
    if (active > 0) throw new BadRequestException('Return all active copies before archiving this book');
    return this.prisma.book.update({ where: { id }, data: { deletedAt: new Date() } });
  }

  async getRoutes(schoolId: string) {
    return this.prisma.transportRoute.findMany({ where: { schoolId }, include: { vehicles: true }, orderBy: { name: 'asc' } });
  }

  async createRoute(schoolId: string, data: any) {
    if (!data.name?.trim() || !data.startPoint?.trim() || !data.endPoint?.trim()) throw new BadRequestException('Route name, start point and end point are required');
    const distance = data.distance === undefined || data.distance === null || data.distance === '' ? null : Number(data.distance);
    if (distance !== null && (!Number.isFinite(distance) || distance < 0)) throw new BadRequestException('Invalid route distance');
    return this.prisma.transportRoute.create({ data: { name: data.name.trim(), description: data.description?.trim() || null, startPoint: data.startPoint.trim(), endPoint: data.endPoint.trim(), stops: data.stops ? String(data.stops) : '', distance, schoolId } });
  }

  async deleteRoute(id: string, schoolId: string) {
    const route = await this.prisma.transportRoute.findFirst({ where: { id, schoolId }, include: { vehicles: { select: { id: true } } } });
    if (!route) throw new NotFoundException('Route not found');
    if (route.vehicles.length) throw new BadRequestException('Remove vehicles from this route before deleting it');
    return this.prisma.transportRoute.delete({ where: { id } });
  }

  async getVehicles(schoolId: string) {
    return this.prisma.vehicle.findMany({ where: { route: { schoolId } }, include: { route: true }, orderBy: { vehicleNo: 'asc' } });
  }

  async createVehicle(schoolId: string, data: any) {
    if (!data.vehicleNo?.trim() || !data.routeId) throw new BadRequestException('Vehicle number and route are required');
    const capacity = Number(data.capacity);
    if (!Number.isInteger(capacity) || capacity < 1) throw new BadRequestException('Vehicle capacity must be at least 1');
    const route = await this.prisma.transportRoute.findFirst({ where: { id: data.routeId, schoolId } });
    if (!route) throw new NotFoundException('Route not found');
    const existing = await this.prisma.vehicle.findUnique({ where: { vehicleNo: data.vehicleNo.trim() }, select: { id: true } });
    if (existing) throw new BadRequestException('Vehicle number already exists');
    return this.prisma.vehicle.create({ data: { vehicleNo: data.vehicleNo.trim(), type: data.type?.trim() || 'Bus', capacity, driverName: data.driverName?.trim() || null, driverPhone: data.driverPhone?.trim() || null, gpsTrackerCode: data.gpsTrackerCode?.trim() || null, routeId: data.routeId } });
  }

  async deleteVehicle(id: string, schoolId: string) {
    const vehicle = await this.prisma.vehicle.findFirst({ where: { id, route: { schoolId } }, include: { assignments: { select: { id: true } } } });
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    if (vehicle.assignments.length) throw new BadRequestException('Remove student transport assignments before deleting this vehicle');
    return this.prisma.vehicle.delete({ where: { id } });
  }

  async getTransportAssignments(schoolId: string) {
    return this.prisma.transportAssignment.findMany({
      where: { vehicle: { route: { schoolId } } },
      include: {
        student: { select: { id: true, name: true, rollNo: true, admissionNo: true, schoolId: true } },
        vehicle: { include: { route: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createTransportAssignment(schoolId: string, data: any) {
    const studentId = String(data.studentId || '').trim();
    const vehicleId = String(data.vehicleId || '').trim();
    if (!studentId || !vehicleId) throw new BadRequestException('Student and vehicle are required');

    const [student, vehicle, existing] = await Promise.all([
      this.prisma.student.findFirst({ where: { id: studentId, schoolId, deletedAt: null }, select: { id: true } }),
      this.prisma.vehicle.findFirst({ where: { id: vehicleId, route: { schoolId } }, include: { route: true, _count: { select: { assignments: true } } } }),
      this.prisma.transportAssignment.findUnique({ where: { studentId }, select: { id: true } }),
    ]);
    if (!student) throw new NotFoundException('Student not found');
    if (!vehicle) throw new NotFoundException('Vehicle not found');
    if (existing) throw new BadRequestException('This student already has a transport assignment');
    if (vehicle._count.assignments >= vehicle.capacity) throw new BadRequestException('Vehicle capacity is full');

    return this.prisma.transportAssignment.create({
      data: {
        studentId,
        vehicleId,
        pickupStop: data.pickupStop?.trim() || null,
        dropoffStop: data.dropoffStop?.trim() || null,
      },
      include: { student: true, vehicle: { include: { route: true } } },
    });
  }

  async updateTransportAssignment(id: string, schoolId: string, data: any) {
    const assignment = await this.prisma.transportAssignment.findFirst({
      where: { id, vehicle: { route: { schoolId } } },
      include: { vehicle: true, student: true },
    });
    if (!assignment) throw new NotFoundException('Transport assignment not found');

    const nextVehicleId = data.vehicleId ? String(data.vehicleId).trim() : assignment.vehicleId;
    if (!nextVehicleId) throw new BadRequestException('Vehicle is required');

    if (nextVehicleId !== assignment.vehicleId) {
      const vehicle = await this.prisma.vehicle.findFirst({ where: { id: nextVehicleId, route: { schoolId } }, include: { _count: { select: { assignments: true } } } });
      if (!vehicle) throw new NotFoundException('Vehicle not found');
      if (vehicle._count.assignments >= vehicle.capacity) throw new BadRequestException('Vehicle capacity is full');
    }

    return this.prisma.transportAssignment.update({
      where: { id },
      data: {
        vehicleId: nextVehicleId,
        pickupStop: data.pickupStop === undefined ? assignment.pickupStop : String(data.pickupStop || '').trim() || null,
        dropoffStop: data.dropoffStop === undefined ? assignment.dropoffStop : String(data.dropoffStop || '').trim() || null,
      },
      include: { student: true, vehicle: { include: { route: true } } },
    });
  }

  async deleteTransportAssignment(id: string, schoolId: string) {
    const assignment = await this.prisma.transportAssignment.findFirst({ where: { id, vehicle: { route: { schoolId } } }, select: { id: true } });
    if (!assignment) throw new NotFoundException('Transport assignment not found');
    return this.prisma.transportAssignment.delete({ where: { id } });
  }
}
