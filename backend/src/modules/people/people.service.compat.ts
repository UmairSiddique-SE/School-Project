import { NotFoundException } from '@nestjs/common';
import { PeopleService } from './people.service';
import { randomBytes } from 'crypto';

declare module './people.service' {
  interface PeopleService {
    deleteStaff(id: string, schoolId: string): Promise<any>;
    getSchoolStats(schoolId: string): Promise<any>;
  }
}

PeopleService.prototype.deleteStaff = async function (id: string, schoolId: string) {
  const service = this as any;
  const staff = await service.prisma.staff.findFirst({ where: { id, schoolId } });
  if (staff) {
    return service.prisma.$transaction(async (tx: any) => {
      await tx.staff.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
      await tx.user.updateMany({ where: { email: staff.email, schoolId }, data: { isActive: false, deletedAt: new Date() } });
    });
  }
  const teacher = await service.prisma.teacher.findFirst({ where: { id, schoolId } });
  if (teacher) return service.deleteTeacher(id, schoolId);
  throw new NotFoundException('Staff member not found');
};

PeopleService.prototype.getSchoolStats = async function (schoolId: string) {
  const service = this as any;
  const now = new Date();
  // Support both UTC and PKT (+05:00) calendar dates so today's marked attendance always matches
  const pktDateStr = new Date(now.getTime() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const utcDateStr = now.toISOString().slice(0, 10);
  const todayStart = new Date(`${pktDateStr}T00:00:00.000Z`);
  const windowStart = new Date(todayStart.getTime() - 6 * 60 * 60 * 1000);
  const windowEnd = new Date(todayStart.getTime() + 24 * 60 * 60 * 1000);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const [studentsCount, teachersCount, parentsCount, staffCount, classesCount, pendingHomeworks, pendingLeaves, overdueLibraryBooks, attendances, feePayments, announcements, recentAdmissions, upcomingExams] = await Promise.all([
    service.prisma.student.count({ where: { schoolId, deletedAt: null } }),
    service.prisma.teacher.count({ where: { schoolId, deletedAt: null } }),
    service.prisma.parent.count({ where: { schoolId, deletedAt: null } }),
    service.prisma.staff.count({ where: { schoolId, deletedAt: null } }),
    service.prisma.class.count({ where: { schoolId, deletedAt: null } }),
    service.prisma.homework.count({ where: { schoolId, dueDate: { gte: new Date() } } }),
    service.prisma.leaveRequest.count({ where: { schoolId, status: 'PENDING' } }),
    service.prisma.bookIssue.count({ where: { book: { schoolId }, returnDate: null, dueDate: { lt: new Date() } } }),
    service.prisma.attendance.findMany({
      where: {
        schoolId,
        student: { deletedAt: null },
        OR: [
          { date: { gte: windowStart, lt: windowEnd } },
          { id: { endsWith: `-${pktDateStr}` } },
          { id: { endsWith: `-${utcDateStr}` } },
        ],
      },
      select: { status: true },
    }),
    service.prisma.feePayment.findMany({ where: { schoolId, student: { deletedAt: null } }, select: { totalPaid: true, amount: true, status: true } }),
    service.prisma.announcement.findMany({ where: { schoolId }, take: 5, orderBy: { publishedAt: 'desc' } }),
    service.prisma.student.findMany({ where: { schoolId, deletedAt: null }, take: 5, orderBy: { admissionDate: 'desc' }, select: { id: true, name: true, admissionDate: true, section: { select: { class: { select: { name: true } } } } } }),
    service.prisma.exam.findMany({ where: { schoolId, deletedAt: null, startDate: { gte: today } }, take: 5, orderBy: { startDate: 'asc' }, select: { id: true, name: true, type: true, startDate: true } }),
  ]);
  const totalTodayAttendance = attendances.length;
  const presentToday = attendances.filter((a: any) => a.status === 'PRESENT').length;
  const absentToday = attendances.filter((a: any) => a.status === 'ABSENT').length;
  const todayAttendancePercentage = totalTodayAttendance > 0 ? Math.round((presentToday / totalTodayAttendance) * 100) : 0;
  const totalRevenue = feePayments.reduce((acc: number, curr: any) => acc + (curr.totalPaid || 0), 0);
  const pendingFees = feePayments.filter((p: any) => p.status === 'PENDING' || p.status === 'OVERDUE').reduce((acc: number, curr: any) => acc + (curr.amount - curr.totalPaid), 0);
  const pendingFeePaymentsCount = feePayments.filter((p: any) => p.status === 'PENDING' || p.status === 'OVERDUE').length;
  return { studentsCount, teachersCount, parentsCount, staffCount, classesCount, todayAttendancePercentage, presentToday, absentToday, totalRevenue, pendingFees, pendingFeePaymentsCount, pendingHomeworks, pendingLeaves, overdueLibraryBooks, announcements, recentAdmissions, upcomingExams };
};

const originalCreateStudent = PeopleService.prototype.createStudent;
PeopleService.prototype.createStudent = async function (schoolId: string, data: any) {
  const hasParentDetails = Boolean(data.fatherName || data.motherName || data.guardianName);
  const payload = hasParentDetails && !data.parentPassword ? { ...data, parentPassword: randomBytes(24).toString('base64url') } : data;
  const result = await originalCreateStudent.call(this, schoolId, payload);
  const service = this as any;

  if (result?.student?.id && data.avatarUrl) {
    await service.prisma.student.update({ where: { id: result.student.id }, data: { avatarUrl: String(data.avatarUrl) } });
  }

  if (!hasParentDetails || !result?.student?.id) return result;
  const link = await service.prisma.studentParent.findFirst({ where: { studentId: result.student.id, isPrimary: true }, select: { parentId: true } });
  if (!link) return result;
  const parent = await service.prisma.parent.findFirst({ where: { id: link.parentId, schoolId }, select: { id: true, userId: true } });
  if (!parent?.userId) return result;
  await service.prisma.$transaction(async (tx: any) => {
    await tx.parent.update({ where: { id: parent.id }, data: { userId: null } });
    await tx.user.deleteMany({ where: { id: parent.userId, schoolId, role: 'PARENT' } });
  });
  return result;
};

const originalUpdateStudent = PeopleService.prototype.updateStudent;
PeopleService.prototype.updateStudent = async function (id: string, schoolId: string, data: any) {
  const service = this as any;
  const normalized = {
    ...data,
    avatarUrl: data.avatarUrl ?? undefined,
    currentAddress: data.currentAddress ?? data.address ?? undefined,
    permanentAddress: data.permanentAddress ?? undefined,
    leavingCertificateUrl: data.leavingCertificateUrl ?? undefined,
    previousAcademicRecord: data.previousAcademicRecord ?? undefined,
    medicalNotes: data.medicalNotes ?? undefined,
    specialRequirements: data.specialRequirements ?? undefined,
  };
  const result = await originalUpdateStudent.call(this, id, schoolId, normalized);
  const extra: any = {};
  const studentKeys = ['avatarUrl', 'leavingCertificateUrl', 'previousAcademicRecord', 'medicalNotes', 'specialRequirements'];
  for (const key of studentKeys) if (data[key] !== undefined) extra[key] = data[key];
  if (data.avatarUrl !== undefined) extra.avatarUrl = data.avatarUrl || null;
  if (Object.keys(extra).length) return service.prisma.student.update({ where: { id }, data: extra, include: { section: { include: { class: true } } } });
  return result;
};
