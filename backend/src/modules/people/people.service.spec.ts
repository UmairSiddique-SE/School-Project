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

describe('PeopleService parent account credentials', () => {
  it('reuses an existing parent account without returning a new unsaved password', async () => {
    const existingParentUser = {
      id: 'parent-user-1',
      schoolId: 'school-1',
      role: 'PARENT',
      isActive: true,
      deletedAt: null,
      passwordHash: 'existing-parent-password-hash',
    };
    const tx = {
      user: {
        create: jest.fn().mockResolvedValue({ id: 'student-user-1' }),
        findUnique: jest.fn().mockResolvedValue(existingParentUser),
      },
      student: { create: jest.fn().mockResolvedValue({ id: 'student-1' }) },
      parent: { findFirst: jest.fn().mockResolvedValue(null), create: jest.fn().mockResolvedValue({ id: 'parent-1' }) },
      studentParent: { create: jest.fn().mockResolvedValue({}) },
    };
    const prisma = {
      student: { findUnique: jest.fn().mockResolvedValue(null) },
      school: { findUnique: jest.fn().mockResolvedValue({ name: 'Test School', code: 'TEST' }) },
      user: {
        findFirst: jest.fn().mockResolvedValue(null),
        findUnique: jest.fn().mockResolvedValue(null),
      },
      $transaction: jest.fn((callback: any) => callback(tx)),
    };
    const service = new PeopleService(prisma as any);

    const result = await service.createStudent('school-1', {
      admissionNo: 'ADM-2026-0010',
      name: 'New Student',
      email: 'student10@school.edu.pk',
      fatherName: 'Parent User',
      parentEmail: 'parent@example.com',
    });

    expect(tx.user.create).toHaveBeenCalledTimes(1);
    expect(tx.user.findUnique).toHaveBeenCalledWith({ where: { email: 'parent@example.com' } });
    expect(result.credentials.parentPassword).toBeNull();
    expect(tx.parent.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ userId: existingParentUser.id }),
    }));
  });

  it('creates a parent portal account and links a student in one transaction', async () => {
    const tx = {
      user: {
        findUnique: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'parent-user-2' }),
      },
      parent: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({ id: 'parent-2', name: 'Parent Two' }),
      },
      student: { findFirst: jest.fn().mockResolvedValue({ id: 'student-2' }) },
      studentParent: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
    };
    const prisma = { $transaction: jest.fn((callback: any) => callback(tx)) };
    const service = new PeopleService(prisma as any);

    const result = await service.createParent('school-1', {
      name: 'Parent Two',
      email: 'parent2@example.com',
      password: 'SecureParentPassword2026!',
      studentId: 'student-2',
    });

    expect(tx.user.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({ email: 'parent2@example.com', role: 'PARENT', schoolId: 'school-1' }),
    }));
    expect(tx.studentParent.create).toHaveBeenCalledWith({
      data: { parentId: 'parent-2', studentId: 'student-2', isPrimary: true },
    });
    expect(result.credentials).toEqual({
      email: 'parent2@example.com',
      password: 'SecureParentPassword2026!',
      reusedAccount: false,
    });
  });

  it('reuses an active parent account when linking another student without changing its password', async () => {
    const existingUser = {
      id: 'parent-user-3',
      schoolId: 'school-1',
      role: 'PARENT',
      isActive: true,
      deletedAt: null,
    };
    const existingParent = { id: 'parent-3', name: 'Parent Three' };
    const tx = {
      user: {
        findUnique: jest.fn().mockResolvedValue(existingUser),
        create: jest.fn(),
      },
      parent: {
        findFirst: jest.fn().mockResolvedValue(existingParent),
        create: jest.fn(),
      },
      student: { findFirst: jest.fn().mockResolvedValue({ id: 'student-3' }) },
      studentParent: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue({}),
      },
    };
    const prisma = { $transaction: jest.fn((callback: any) => callback(tx)) };
    const service = new PeopleService(prisma as any);

    const result = await service.createParent('school-1', {
      name: 'Parent Three',
      email: 'parent3@example.com',
      studentId: 'student-3',
    });

    expect(tx.user.create).not.toHaveBeenCalled();
    expect(tx.parent.create).not.toHaveBeenCalled();
    expect(tx.studentParent.create).toHaveBeenCalledWith({
      data: { parentId: 'parent-3', studentId: 'student-3', isPrimary: true },
    });
    expect(result.credentials).toEqual({
      email: 'parent3@example.com',
      password: null,
      reusedAccount: true,
    });
  });

});
