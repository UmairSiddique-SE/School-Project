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
