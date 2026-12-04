import { AttendanceService } from './attendance.service';

describe('AttendanceService notification preference', () => {
  const prisma = {
    section: { findFirst: jest.fn() },
    student: { findMany: jest.fn() },
    academicYear: { findFirst: jest.fn() },
    attendance: { upsert: jest.fn(), findMany: jest.fn() },
    user: { findMany: jest.fn() },
    $transaction: jest.fn(),
  };
  const notificationService = { createForUsers: jest.fn() };
  let service: AttendanceService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.section.findFirst.mockResolvedValue({
      id: 'section-a',
      name: 'Section A',
      teacherId: null,
    });
    prisma.student.findMany.mockResolvedValue([
      { id: 'student-a', name: 'Test Student', email: null, parents: [] },
    ]);
    prisma.academicYear.findFirst.mockResolvedValue(null);
    prisma.attendance.upsert.mockResolvedValue({ id: 'attendance-a' });
    prisma.$transaction.mockResolvedValue([{ id: 'attendance-a' }]);
    prisma.user.findMany
      .mockResolvedValueOnce([{ id: 'admin-a' }])
      .mockResolvedValueOnce([]);
    service = new AttendanceService(prisma as any, notificationService as any);
  });

  const attendanceInput = {
    sectionId: 'section-a',
    date: '2026-11-30',
    records: [{ studentId: 'student-a', status: 'PRESENT' }],
  };

  it('returns unmarked students without defaulting them to Present and orders by roll number', async () => {
    prisma.student.findMany.mockResolvedValueOnce([
      { id: 'student-b', name: 'Second Student', rollNo: '10', admissionNo: 'A10' },
      { id: 'student-a', name: 'First Student', rollNo: '2', admissionNo: 'A2' },
    ]);
    prisma.attendance.findMany.mockResolvedValueOnce([]);

    const result = await service.getAttendanceForSection('school-a', 'section-a', '2026-11-30', { role: 'SCHOOL_ADMIN' });

    expect(prisma.student.findMany).toHaveBeenCalledWith(expect.objectContaining({
      orderBy: [{ rollNo: 'asc' }, { name: 'asc' }],
    }));
    expect(result.students.every((student: any) => student.status === null)).toBe(true);
  });

  it('rejects unmarked records instead of silently saving them as Present', async () => {
    await expect(service.markAttendance(
      'school-a',
      { ...attendanceInput, records: [{ studentId: 'student-a' }] },
      { role: 'SCHOOL_ADMIN' },
    )).rejects.toThrow('Attendance status must be PRESENT, ABSENT, LATE, or LEAVE');
  });

  it('does not send notifications when the teacher disables them', async () => {
    await service.markAttendance(
      'school-a',
      { ...attendanceInput, notifyParents: false },
      { role: 'SCHOOL_ADMIN' },
    );

    expect(prisma.user.findMany).not.toHaveBeenCalled();
    expect(notificationService.createForUsers).not.toHaveBeenCalled();
  });

  it('keeps sending notifications when no preference is supplied', async () => {
    await service.markAttendance(
      'school-a',
      attendanceInput,
      { role: 'SCHOOL_ADMIN' },
    );

    expect(prisma.user.findMany).toHaveBeenCalled();
    expect(notificationService.createForUsers).toHaveBeenCalledWith(
      ['admin-a'],
      'school-a',
      expect.objectContaining({ type: 'ATTENDANCE' }),
    );
  });
});
