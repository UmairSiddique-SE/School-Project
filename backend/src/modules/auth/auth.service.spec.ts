import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';

describe('AuthService refresh token validation', () => {
  const prisma = {
    refreshToken: { findUnique: jest.fn(), update: jest.fn() },
    user: {},
  };
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(
      prisma as any,
      { sign: jest.fn() } as any,
      { get: jest.fn().mockReturnValue('15m') } as any,
      {} as any,
    );
  });

  it('rejects unknown refresh tokens', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue(null);

    await expect(service.refreshToken('unknown-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.refreshToken.update).not.toHaveBeenCalled();
  });

  it.each([
    ['revoked', new Date(Date.now() + 60_000)],
    [null, new Date(Date.now() - 60_000)],
  ])('rejects revoked or expired refresh tokens', async (revokedAt, expiresAt) => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      revokedAt,
      expiresAt,
      user: { role: 'SCHOOL_ADMIN' },
    });

    await expect(service.refreshToken('invalid-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.refreshToken.update).not.toHaveBeenCalled();
  });
});
