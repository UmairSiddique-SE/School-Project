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
});
