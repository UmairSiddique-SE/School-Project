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


describe('AdminService database viewer tenant filters', () => {
  const makeService = () => {
    const model = { count: jest.fn().mockResolvedValue(1), findMany: jest.fn().mockResolvedValue([{ id: 'record-1' }]) };
    const prisma = { room: model, section: model, examResult: model } as any;
    return { service: new AdminService(prisma, {} as any), model };
  };

  it('filters rooms through their building school relation', async () => {
    const { service, model } = makeService();

    await service.getDatabaseRecords('rooms', 'school-1');

    expect(model.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { AND: [{ building: { schoolId: 'school-1' } }] },
    }));
  });

  it('filters sections through their class school relation', async () => {
    const { service, model } = makeService();

    await service.getDatabaseRecords('sections', 'school-1');

    expect(model.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ AND: [{ class: { schoolId: 'school-1' } }], deletedAt: null }),
    }));
  });

  it('keeps exam results within the selected school through exam or student ownership', async () => {
    const { service, model } = makeService();

    await service.getDatabaseRecords('examResults', 'school-1');

    expect(model.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { AND: [{ OR: [{ exam: { schoolId: 'school-1' } }, { student: { schoolId: 'school-1' } }] }] },
    }));
  });
  it('keeps exam-result tenant ownership in an explicit AND scope', async () => {
    const { service, model } = makeService();

    await service.getDatabaseRecords('examResults', 'school-1', 'math');

    expect(model.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        AND: [{ OR: [{ exam: { schoolId: 'school-1' } }, { student: { schoolId: 'school-1' } }] }],
      },
    }));
  });

});

describe('AdminService email connection status', () => {
  it('returns safe SMTP connection diagnostics from the mail service', async () => {
    const status = {
      provider: 'SMTP',
      configured: true,
      senderConfigured: true,
      connected: true,
      sender: 'SchoolOS Support <support@schoolos.click>',
      host: 'smtp-relay.brevo.com',
      port: 587,
      checkedAt: new Date().toISOString(),
    };
    const mailService = { getConnectionStatus: jest.fn().mockResolvedValue(status) };
    const service = new AdminService({} as PrismaService, mailService as any);

    await expect(service.getEmailConnectionStatus()).resolves.toEqual(status);
    expect(mailService.getConnectionStatus).toHaveBeenCalledTimes(1);
  });
});
