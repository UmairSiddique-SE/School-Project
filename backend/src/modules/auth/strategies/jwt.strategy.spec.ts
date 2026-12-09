import { UnauthorizedException } from '@nestjs/common';
import { JwtStrategy, JwtPayload } from './jwt.strategy';

describe('JwtStrategy.validate', () => {
  const payload: JwtPayload = {
    sub: 'user-1',
    email: 'admin@schoolos.click',
    role: 'SUPER_ADMIN',
  };

  let strategy: JwtStrategy;
  let prisma: { user: { findUnique: jest.Mock }; schoolRequest?: { findFirst: jest.Mock } };

  beforeEach(() => {
    prisma = {
      user: { findUnique: jest.fn() },
      schoolRequest: { findFirst: jest.fn() },
    };
    const config = { get: jest.fn().mockReturnValue('test-jwt-secret-at-least-16-chars') };
    strategy = new JwtStrategy(config as any, prisma as any);
  });

  it('rejects an inactive Super Admin even though the role is platform-level', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: payload.email,
      name: 'Super Admin',
      role: 'SUPER_ADMIN',
      isActive: false,
      deletedAt: null,
      schoolId: null,
      school: null,
    });

    await expect(strategy.validate(payload)).rejects.toBeInstanceOf(UnauthorizedException);
  });


  it('allows an inactive School Admin to keep only the pending onboarding session', async () => {
    const pendingAdmin = {
      id: 'user-2',
      email: 'admin@schoolos.click',
      name: 'School Admin',
      role: 'SCHOOL_ADMIN',
      isActive: false,
      deletedAt: null,
      schoolId: 'school-1',
      school: {
        name: 'Test School',
        slug: 'test-school',
        isActive: false,
        subscription: { plan: 'PROFESSIONAL', status: 'PENDING', endDate: new Date(Date.now() + 86400000) },
      },
    };
    prisma.user.findUnique.mockResolvedValue(pendingAdmin);
    prisma.schoolRequest!.findFirst.mockResolvedValue({ id: 'request-1' });

    const result = await strategy.validate({ ...payload, sub: 'user-2', email: pendingAdmin.email, role: 'SCHOOL_ADMIN' });

    expect((result as any).activationStatus).toBe('APPROVAL_PENDING');
  });

  it('rejects a soft-deleted Super Admin', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'user-1',
      email: payload.email,
      name: 'Super Admin',
      role: 'SUPER_ADMIN',
      isActive: true,
      deletedAt: new Date(),
      schoolId: null,
      school: null,
    });

    await expect(strategy.validate(payload)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('continues to accept an active, non-deleted Super Admin', async () => {
    const activeUser = {
      id: 'user-1',
      email: payload.email,
      name: 'Super Admin',
      role: 'SUPER_ADMIN',
      isActive: true,
      deletedAt: null,
      schoolId: null,
      school: null,
    };
    prisma.user.findUnique.mockResolvedValue(activeUser);

    await expect(strategy.validate(payload)).resolves.toEqual(activeUser);
  });
});
