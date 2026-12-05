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
