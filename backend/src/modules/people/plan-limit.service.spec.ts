import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { PlanLimitService } from './plan-limit.service';

describe('PlanLimitService student capacity', () => {
  const setup = (maxStudents: number, currentStudents = 0) => {
    const prisma = {
      subscription: { findUnique: jest.fn().mockResolvedValue({ plan: 'PREMIUM' }) },
      platformPlan: { findUnique: jest.fn().mockResolvedValue({ planKey: 'PREMIUM', name: 'Premium', maxStudents, maxTeachers: 999999, isActive: true }) },
      student: { count: jest.fn().mockResolvedValue(currentStudents) },
    } as unknown as PrismaService;
    return { service: new PlanLimitService(prisma), prisma };
  };

  it('does not cap student creation for the unlimited Premium plan', async () => {
    const { service, prisma } = setup(999999);
    await expect(service.assertStudentCapacity('school-1', 2500)).resolves.toBeUndefined();
    expect((prisma.student as any).count).not.toHaveBeenCalled();
  });

  it('enforces the Professional student limit', async () => {
    const { service, prisma } = setup(500, 499);
    await expect(service.assertStudentCapacity('school-1', 2)).rejects.toBeInstanceOf(BadRequestException);
    expect((prisma.student as any).count).toHaveBeenCalledWith({ where: { schoolId: 'school-1', deletedAt: null } });
  });

  it('allows Professional schools to add students while within their limit', async () => {
    const { service } = setup(500, 498);
    await expect(service.assertStudentCapacity('school-1', 2)).resolves.toBeUndefined();
  });
});
