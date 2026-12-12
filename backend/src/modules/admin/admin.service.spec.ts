import { BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { AdminService } from './admin.service';

describe('AdminService subscription plan changes', () => {
  it('rejects plan keys that are not part of the public catalogue', async () => {
    const prisma = {
      platformPlan: { findFirst: jest.fn() },
      subscription: { update: jest.fn() },
    } as unknown as PrismaService;
    const service = new AdminService(prisma, {} as any);

    await expect(service.changePlan('school-1', 'LEGACY_ENTERPRISE')).rejects.toBeInstanceOf(BadRequestException);
    expect((prisma.platformPlan as any).findFirst).not.toHaveBeenCalled();
    expect((prisma.subscription as any).update).not.toHaveBeenCalled();
  });

  it.each(['FREE_TRIAL', 'PROFESSIONAL', 'PREMIUM'])('assigns active public plan %s', async (planKey) => {
    const price = planKey === 'FREE_TRIAL' ? 0 : planKey === 'PREMIUM' ? 5000 : 3000;
    const plan = { planKey, price, currency: 'PKR', isActive: true };
    const subscription = { schoolId: 'school-1', plan: planKey };
    const prisma = {
      platformPlan: { findFirst: jest.fn().mockResolvedValue(plan) },
      subscription: { update: jest.fn().mockResolvedValue(subscription) },
    } as unknown as PrismaService;
    const service = new AdminService(prisma, {} as any);

    await expect(service.changePlan('school-1', planKey)).resolves.toEqual(subscription);
    expect((prisma.platformPlan as any).findFirst).toHaveBeenCalledWith({
      where: { planKey, isActive: true },
    });
  });

  it('rejects unknown plan keys', async () => {
    const planKey = 'LEGACY_ENTERPRISE';
    const prisma = {
      platformPlan: { findFirst: jest.fn() },
      subscription: { update: jest.fn() },
    } as unknown as PrismaService;
    const service = new AdminService(prisma, {} as any);
    await expect(service.changePlan('school-1', planKey)).rejects.toBeInstanceOf(BadRequestException);
    expect((prisma.platformPlan as any).findFirst).not.toHaveBeenCalled();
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


describe('AdminService school contact profile updates', () => {
  it('persists a normalized contact email separately from the physical address', async () => {
    const updated = { id: 'school-1', email: 'office@example.com', address: 'Main Road' };
    const prisma = {
      school: {
        findUnique: jest.fn().mockResolvedValue({ id: 'school-1' }),
        update: jest.fn().mockResolvedValue(updated),
      },
    } as unknown as PrismaService;
    const service = new AdminService(prisma, {} as any);

    await expect(service.updateSchool('school-1', {
      email: ' Office@Example.com ',
      address: 'Main Road',
    })).resolves.toEqual(updated);

    expect((prisma.school as any).update).toHaveBeenCalledWith({
      where: { id: 'school-1' },
      data: { email: 'office@example.com', address: 'Main Road' },
    });
  });
});
