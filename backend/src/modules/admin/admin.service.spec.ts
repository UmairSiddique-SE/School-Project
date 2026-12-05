import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AdminService } from './admin.service';

describe('AdminService subscription plan changes', () => {
  it('rejects legacy plans and only exposes Professional', async () => {
    const prisma = {
      platformPlan: { findFirst: jest.fn() },
      subscription: { update: jest.fn() },
    } as unknown as PrismaService;
    const service = new AdminService(prisma);

    await expect(service.changePlan('school-1', 'PREMIUM')).rejects.toBeInstanceOf(BadRequestException);
    expect((prisma.platformPlan as any).findFirst).not.toHaveBeenCalled();
    expect((prisma.subscription as any).update).not.toHaveBeenCalled();
  });

  it('assigns the active Professional plan', async () => {
    const plan = { planKey: 'PROFESSIONAL', price: 3000, currency: 'PKR', isActive: true };
    const subscription = { schoolId: 'school-1', plan: 'PROFESSIONAL' };
    const prisma = {
      platformPlan: { findFirst: jest.fn().mockResolvedValue(plan) },
      subscription: { update: jest.fn().mockResolvedValue(subscription) },
    } as unknown as PrismaService;
    const service = new AdminService(prisma);

    await expect(service.changePlan('school-1', 'PROFESSIONAL')).resolves.toEqual(subscription);
    expect((prisma.platformPlan as any).findFirst).toHaveBeenCalledWith({
      where: { planKey: 'PROFESSIONAL', isActive: true },
    });
  });
});
