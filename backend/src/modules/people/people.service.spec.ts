import { BadRequestException } from '@nestjs/common';
import { PeopleService } from './people.service';

describe('PeopleService teacher profile scope', () => {
  const prisma = {
    teacher: { findMany: jest.fn() },
  };
  let service: PeopleService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PeopleService(prisma as any);
    prisma.teacher.findMany.mockResolvedValue([]);
  });

  it('does not expose other teachers or payroll data to a teacher account', async () => {
    await service.getTeachers('school-1', 'teacher@example.com');

    expect(prisma.teacher.findMany).toHaveBeenCalledWith({
      where: {
        schoolId: 'school-1',
        email: 'teacher@example.com',
        deletedAt: null,
        isActive: true,
      },
      select: {
        id: true,
        name: true,
        email: true,
        employeeNo: true,
      },
      orderBy: { name: 'asc' },
    });
  });
});


describe('PeopleService parent login credential updates', () => {
  it('updates the parent email and password and revokes existing sessions', async () => {
    const tx = {
      user: {
        findFirst: jest.fn().mockResolvedValue({ id: 'parent-user', isActive: true }),
        update: jest.fn().mockResolvedValue({}),
      },
      parent: { update: jest.fn().mockResolvedValue({}) },
      trustedDevice: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      loginOtpChallenge: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
      refreshToken: { deleteMany: jest.fn().mockResolvedValue({ count: 1 }) },
    };
    const prisma = {
      parent: {
        findFirst: jest.fn().mockResolvedValue({
          id: 'parent-1', name: 'Parent One', email: 'old@parent.edu', userId: 'parent-user',
        }),
      },
      user: {
        findFirst: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn((callback: any) => callback(tx)),
    };
    const service = new PeopleService(prisma as any);

    const result = await service.updateParentCredentials('parent-1', 'school-1', {
      email: 'parent@example.com',
      password: 'NewParentPassword123!',
    });

    expect(result).toEqual({ id: 'parent-1', name: 'Parent One', email: 'parent@example.com' });
    expect(tx.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'parent-user' },
      data: expect.objectContaining({ email: 'parent@example.com', emailVerified: false }),
    }));
    expect(tx.trustedDevice.deleteMany).toHaveBeenCalledWith({ where: { userId: 'parent-user' } });
    expect(tx.loginOtpChallenge.deleteMany).toHaveBeenCalledWith({ where: { userId: 'parent-user' } });
    expect(tx.refreshToken.deleteMany).toHaveBeenCalledWith({ where: { userId: 'parent-user' } });
  });

  it('rejects synthetic parent email placeholders', async () => {
    const prisma = { parent: { findFirst: jest.fn().mockResolvedValue({ id: 'parent-1', name: 'Parent One', userId: 'parent-user' }) } };
    const service = new PeopleService(prisma as any);

    await expect(service.updateParentCredentials('parent-1', 'school-1', {
      email: 'ADM2026_parent@school.edu.pk',
      password: 'NewParentPassword123!',
    })).rejects.toBeInstanceOf(BadRequestException);
  });
});


describe('PeopleService parent, payroll, and leave safeguards', () => {
  const prisma: any = {
    $queryRaw: jest.fn(),
    student: { findFirst: jest.fn() },
    parent: { findFirst: jest.fn() },
    studentParent: { create: jest.fn(), findUnique: jest.fn() },
    teacher: { findFirst: jest.fn() },
    staff: { findFirst: jest.fn() },
    payroll: { create: jest.fn(), findMany: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn(), findUnique: jest.fn() },
    leaveRequest: { create: jest.fn(), updateMany: jest.fn(), findMany: jest.fn(), findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  let service: PeopleService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PeopleService(prisma);
  });

  it('rejects invalid CNIC before querying parent records', async () => {
    await expect(service.lookupParentByCnic('school-1', '12345')).rejects.toThrow('13-digit CNIC');
    expect(prisma.$queryRaw).not.toHaveBeenCalled();
  });

  it('requires explicit confirmation before linking a parent to a student', async () => {
    await expect(service.linkStudentToParent('school-1', {
      studentId: 'student-1',
      parentId: 'parent-1',
    })).rejects.toThrow('Admin confirmation');
    expect(prisma.student.findFirst).not.toHaveBeenCalled();
    expect(prisma.parent.findFirst).not.toHaveBeenCalled();
  });

  it('rejects payroll with an invalid month before touching the database', async () => {
    await expect(service.generatePayroll('school-1', {
      teacherId: 'teacher-1',
      month: 13,
      year: 2026,
      basicSalary: 50000,
    })).rejects.toThrow('Month must be between 1 and 12');
    expect(prisma.teacher.findFirst).not.toHaveBeenCalled();
    expect(prisma.payroll.create).not.toHaveBeenCalled();
  });

  it('rejects payroll when staff and teacher are both supplied', async () => {
    await expect(service.generatePayroll('school-1', {
      staffId: 'staff-1',
      teacherId: 'teacher-1',
      month: 12,
      year: 2026,
      basicSalary: 50000,
    })).rejects.toThrow('Select exactly one');
  });

  it('rejects invalid leave date ranges before creating a request', async () => {
    await expect(service.createLeaveRequest('school-1', { role: 'SCHOOL_ADMIN' }, {
      teacherId: 'teacher-1',
      type: 'CASUAL',
      startDate: '2026-12-10',
      endDate: '2026-12-01',
      reason: 'Personal',
    })).rejects.toThrow('valid leave date range');
    expect(prisma.leaveRequest.create).not.toHaveBeenCalled();
  });
});


describe('PeopleService parent registration validation', () => {
  const prisma: any = {};
  let service: PeopleService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new PeopleService(prisma);
  });

  it('requires a deliverable email instead of generating a fake parent inbox', async () => {
    await expect(service.createParent('school-1', {
      name: 'Parent Example',
      email: '',
      phone: '0300-1234567',
      password: 'SecureParentPassword123!',
    })).rejects.toThrow('real parent email address');
  });

  it('validates phone numbers before creating parent or user rows', async () => {
    await expect(service.createParent('school-1', {
      name: 'Parent Example',
      email: 'parent@example.com',
      phone: 'abc',
      password: 'SecureParentPassword123!',
    })).rejects.toThrow('valid parent phone number');
  });
});
