import { BadRequestException, UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import * as bcrypt from 'bcryptjs';

describe('AuthService refresh token validation', () => {
  const prisma = {
    refreshToken: { findUnique: jest.fn(), update: jest.fn(), create: jest.fn().mockResolvedValue({}) },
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

  it('requires a real transaction reference or payment screenshot before accepting onboarding payment', async () => {
    await expect(service.submitOnboardingPayment(
      { schoolId: 'school-1', plan: 'PROFESSIONAL', method: 'ONLINE' } as any,
      { schoolId: 'school-1', role: 'SCHOOL_ADMIN' } as any,
    )).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects the legacy auto-generated payment reference without a screenshot', async () => {
    await expect(service.submitOnboardingPayment(
      { schoolId: 'school-1', plan: 'PROFESSIONAL', method: 'JAZZCASH', reference: 'EDU-12345678' } as any,
      { schoolId: 'school-1', role: 'SCHOOL_ADMIN' } as any,
    )).rejects.toBeInstanceOf(BadRequestException);
  });

  it('rejects unknown refresh tokens', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue(null);

    await expect(service.refreshToken('unknown-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(prisma.refreshToken.update).not.toHaveBeenCalled();
  });


  it('allows an expired school admin to refresh into the renewal onboarding session', async () => {
    prisma.refreshToken.findUnique.mockResolvedValue({
      id: 'refresh-1',
      revokedAt: null,
      expiresAt: new Date(Date.now() + 60_000),
      user: {
        id: 'admin-1',
        email: 'admin@schoolos.click',
        role: 'SCHOOL_ADMIN',
        schoolId: 'school-1',
        isActive: false,
        school: {
          isActive: false,
          subscription: { status: 'EXPIRED', endDate: new Date(Date.now() - 60_000) },
        },
      },
    });

    await expect(service.refreshToken('expired-admin-token')).resolves.toBeDefined();
    expect(prisma.refreshToken.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'refresh-1' },
    }));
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


describe('AuthService new-device login OTP', () => {
  const prisma = {
    loginOtpChallenge: {
      findUnique: jest.fn(),
      update: jest.fn().mockResolvedValue({}),
    },
    trustedDevice: { create: jest.fn().mockResolvedValue({}) },
    user: { findFirst: jest.fn(), update: jest.fn().mockResolvedValue({}) },
    schoolRequest: { findFirst: jest.fn() },
    refreshToken: { create: jest.fn().mockResolvedValue({}) },
  };
  let service: AuthService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new AuthService(
      prisma as any,
      { sign: jest.fn().mockReturnValue('access-token') } as any,
      { get: jest.fn((key: string) => key === 'JWT_REFRESH_EXPIRATION' ? '7d' : '15m') } as any,
      {} as any,
    );
  });

  it('rejects a soft-deleted Super Admin before checking credentials or sending OTP', async () => {
    prisma.user.findFirst.mockResolvedValue({
      id: 'deleted-super-admin',
      email: 'deleted@schoolos.click',
      name: 'Deleted Super Admin',
      role: 'SUPER_ADMIN',
      isActive: true,
      deletedAt: new Date(),
      emailVerified: true,
      school: null,
    });

    await expect(service.login({
      email: 'deleted@schoolos.click',
      password: 'any-password',
      portalRole: 'SUPER_ADMIN',
    } as any)).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('verifies a valid code, issues tokens, and registers a 30-day trusted device', async () => {
    prisma.loginOtpChallenge.findUnique.mockResolvedValue({
      id: 'challenge-1',
      userId: 'user-1',
      otpHash: await bcrypt.hash('123456', 4),
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      user: {
        id: 'user-1', name: 'School Admin', email: 'admin@schoolos.click',
        role: 'SCHOOL_ADMIN', schoolId: null, loginId: null, phone: null,
        isActive: true, emailVerified: true, school: null,
      },
    });

    const result = await service.verifyLoginOtp('challenge-1', '123456');

    expect(result.user.email).toBe('admin@schoolos.click');
    expect(result.accessToken).toBe('access-token');
    expect(result.trustedDeviceToken).toHaveLength(64);
    expect(prisma.trustedDevice.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        userId: 'user-1',
        expiresAt: expect.any(Date),
        tokenHash: expect.any(String),
      }),
    }));
    expect(prisma.refreshToken.create).toHaveBeenCalled();
  });

  it('allows a school admin to verify a new-device OTP while their school is awaiting payment approval', async () => {
    prisma.loginOtpChallenge.findUnique.mockResolvedValue({
      id: 'challenge-pending-school',
      userId: 'user-1',
      otpHash: await bcrypt.hash('123456', 4),
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      user: {
        id: 'user-1', name: 'School Admin', email: 'admin@schoolos.click',
        role: 'SCHOOL_ADMIN', schoolId: 'school-1', loginId: 'admin01@school.edu.pk', phone: null,
        isActive: false, emailVerified: true,
        school: {
          id: 'school-1', name: 'Test School', slug: 'test-school', code: 'TEST',
          isActive: false,
          subscription: { plan: 'PROFESSIONAL', status: 'PENDING', endDate: new Date(Date.now() + 86400000) },
        },
      },
    });
    prisma.schoolRequest.findFirst.mockResolvedValue({ id: 'request-1' });

    const result = await service.verifyLoginOtp('challenge-pending-school', '123456');

    expect(result.user.role).toBe('SCHOOL_ADMIN');
    expect(result.accessToken).toBe('access-token');
    expect(prisma.schoolRequest.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { email: 'admin@schoolos.click', status: 'PENDING' },
    }));
  });


  it('allows an expired school admin to verify a new-device OTP for renewal', async () => {
    prisma.loginOtpChallenge.findUnique.mockResolvedValue({
      id: 'challenge-expired-school',
      userId: 'admin-1',
      otpHash: await bcrypt.hash('123456', 4),
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      user: {
        id: 'admin-1', name: 'School Admin', email: 'admin@schoolos.click',
        role: 'SCHOOL_ADMIN', schoolId: 'school-1', loginId: 'admin01@school.edu.pk', phone: null,
        isActive: false, emailVerified: true,
        school: {
          id: 'school-1', name: 'Expired School', slug: 'expired-school', code: 'EXPIRED',
          isActive: false,
          subscription: { plan: 'PROFESSIONAL', status: 'EXPIRED', endDate: new Date(Date.now() - 86400000) },
        },
      },
    });
    prisma.schoolRequest.findFirst.mockResolvedValue(null);

    const result = await service.verifyLoginOtp('challenge-expired-school', '123456');

    expect(result.user.activationStatus).toBe('PAYMENT_PENDING');
    expect(result.user.schoolSlug).toBe('expired-school');
    expect(prisma.trustedDevice.create).toHaveBeenCalled();
  });

  it('rejects a soft-deleted user before issuing a trusted device', async () => {
    prisma.loginOtpChallenge.findUnique.mockResolvedValue({
      id: 'challenge-deleted-user',
      userId: 'user-deleted',
      otpHash: await bcrypt.hash('123456', 4),
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      user: {
        id: 'user-deleted', name: 'Deleted User', email: 'deleted@schoolos.click',
        role: 'SUPER_ADMIN', isActive: true, emailVerified: true,
        deletedAt: new Date(), school: null,
      },
    });

    await expect(service.verifyLoginOtp('challenge-deleted-user', '123456'))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.trustedDevice.create).not.toHaveBeenCalled();
  });

  it('accepts a correct OTP on the fifth and final allowed attempt', async () => {
    prisma.loginOtpChallenge.findUnique.mockResolvedValue({
      id: 'challenge-final-attempt',
      userId: 'user-1',
      otpHash: await bcrypt.hash('123456', 4),
      attempts: 4,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      user: {
        id: 'user-1', name: 'School Admin', email: 'admin@schoolos.click',
        role: 'SCHOOL_ADMIN', schoolId: null, loginId: null, phone: null,
        isActive: true, emailVerified: true, school: null,
      },
    });

    const result = await service.verifyLoginOtp('challenge-final-attempt', '123456');

    expect(result.user.email).toBe('admin@schoolos.click');
    expect(result.accessToken).toBe('access-token');
    expect(prisma.trustedDevice.create).toHaveBeenCalled();
    expect(prisma.refreshToken.create).toHaveBeenCalled();
  });

  it('rejects an incorrect code and never trusts the device', async () => {
    prisma.loginOtpChallenge.findUnique.mockResolvedValue({
      id: 'challenge-2',
      userId: 'user-1',
      otpHash: await bcrypt.hash('654321', 4),
      attempts: 0,
      expiresAt: new Date(Date.now() + 60_000),
      usedAt: null,
      user: { id: 'user-1', isActive: true, emailVerified: true, school: null },
    });

    await expect(service.verifyLoginOtp('challenge-2', '123456')).rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.trustedDevice.create).not.toHaveBeenCalled();
    expect(prisma.refreshToken.create).not.toHaveBeenCalled();
  });
});


describe('AuthService onboarding renewal payment', () => {
  const tx = {
    onboardingPayment: {
      findFirst: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockResolvedValue({ id: 'payment-1', status: 'PENDING' }),
    },
    subscription: { update: jest.fn().mockResolvedValue({}) },
    school: { update: jest.fn().mockResolvedValue({}) },
    user: { findMany: jest.fn().mockResolvedValue([{ id: 'admin-1' }, { id: 'teacher-1' }]) },
    refreshToken: { updateMany: jest.fn().mockResolvedValue({ count: 2 }) },
  };
  const prisma = {
    platformPlan: {
      findUnique: jest.fn().mockResolvedValue({
        planKey: 'PROFESSIONAL', name: 'Professional', price: 3000,
        currency: 'PKR', isActive: true,
      }),
    },
    school: {
      findUnique: jest.fn().mockResolvedValue({
        id: 'school-1', isActive: true,
        subscription: { status: 'ACTIVE', endDate: new Date(Date.now() + 10 * 86400000) },
      }),
    },
    $transaction: jest.fn((callback: any) => callback(tx)),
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

  it('keeps an active school and its sessions available when renewal payment is submitted before expiry', async () => {
    await service.submitOnboardingPayment({
      schoolId: 'school-1',
      plan: 'PROFESSIONAL',
      method: 'BANK_TRANSFER',
      reference: 'TXN-RENEW-12345',
    } as any, { schoolId: 'school-1', role: 'SCHOOL_ADMIN' } as any);

    expect(tx.onboardingPayment.create).toHaveBeenCalled();
    expect(tx.school.update).not.toHaveBeenCalled();
    expect(tx.subscription.update).not.toHaveBeenCalled();
    expect(tx.refreshToken.updateMany).not.toHaveBeenCalled();
  });
});


describe('AuthService parent portal authentication', () => {
  it('requires the explicit Parent portal role for parent accounts', async () => {
    const parent = {
      id: 'parent-1', email: 'parent@example.com', name: 'Parent User',
      role: 'PARENT', schoolId: 'school-1', passwordHash: await bcrypt.hash('parent-password', 4),
      isActive: true, emailVerified: true, deletedAt: null, school: null,
    };
    const prisma = {
      user: { findFirst: jest.fn().mockResolvedValue(parent) },
      trustedDevice: { findFirst: jest.fn().mockResolvedValue(null) },
      loginOtpChallenge: { updateMany: jest.fn(), create: jest.fn() },
    };
    const service = new AuthService(
      prisma as any, { sign: jest.fn() } as any,
      { get: jest.fn().mockReturnValue('15m') } as any,
      { sendLoginOtp: jest.fn().mockResolvedValue(true) } as any,
    );

    await expect(service.login({ email: parent.email, password: 'parent-password' } as any))
      .rejects.toBeInstanceOf(UnauthorizedException);
    expect(prisma.loginOtpChallenge.create).not.toHaveBeenCalled();
  });
  it('starts email OTP verification for an active parent account', async () => {
    const parent = {
      id: 'parent-1',
      name: 'Parent User',
      email: 'parent@example.com',
      role: 'PARENT',
      schoolId: 'school-1',
      loginId: 'parent-001',
      phone: null,
      passwordHash: await bcrypt.hash('parent-password', 4),
      isActive: true,
      emailVerified: false,
      deletedAt: null,
      school: {
        id: 'school-1',
        name: 'Test School',
        slug: 'test-school',
        code: 'TEST',
        isActive: true,
        subscription: {
          plan: 'PROFESSIONAL',
          status: 'ACTIVE',
          endDate: new Date(Date.now() + 86400000),
        },
      },
    };
    const prisma = {
      school: { findUnique: jest.fn().mockResolvedValue({ id: 'school-1' }) },
      user: { findFirst: jest.fn().mockResolvedValue(parent) },
      trustedDevice: { findFirst: jest.fn().mockResolvedValue(null) },
      loginOtpChallenge: {
        updateMany: jest.fn().mockResolvedValue({ count: 0 }),
        create: jest.fn().mockResolvedValue({}),
      },
    };
    const mailService = { sendLoginOtp: jest.fn().mockResolvedValue(true) };
    const service = new AuthService(
      prisma as any,
      { sign: jest.fn() } as any,
      { get: jest.fn().mockReturnValue('15m') } as any,
      mailService as any,
    );

    const result = await service.login({
      email: parent.email,
      password: 'parent-password',
      schoolSlug: 'test-school',
      portalRole: 'PARENT',
    } as any);

    expect(result.verificationRequired).toBe(true);
    expect(result.loginChallengeId).toBeDefined();
    expect(mailService.sendLoginOtp).toHaveBeenCalledWith(parent.email, expect.any(String));
    expect(prisma.user.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ role: 'PARENT' }),
    }));
  });


  it('verifies a parent email through the first-login OTP before issuing a session', async () => {
    const prisma = {
      loginOtpChallenge: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'parent-challenge-1',
          userId: 'parent-1',
          otpHash: await bcrypt.hash('123456', 4),
          attempts: 0,
          expiresAt: new Date(Date.now() + 60000),
          usedAt: null,
          user: {
            id: 'parent-1',
            name: 'Parent User',
            email: 'parent@example.com',
            role: 'PARENT',
            schoolId: 'school-1',
            loginId: 'parent-001',
            phone: null,
            isActive: true,
            emailVerified: false,
            deletedAt: null,
            school: {
              id: 'school-1',
              name: 'Test School',
              slug: 'test-school',
              isActive: true,
              subscription: {
                plan: 'PROFESSIONAL',
                status: 'ACTIVE',
                endDate: new Date(Date.now() + 86400000),
              },
            },
          },
        }),
        update: jest.fn().mockResolvedValue({}),
      },
      trustedDevice: { create: jest.fn().mockResolvedValue({}) },
      user: { update: jest.fn().mockResolvedValue({}) },
      refreshToken: { create: jest.fn().mockResolvedValue({}) },
    };
    const service = new AuthService(
      prisma as any,
      { sign: jest.fn().mockReturnValue('parent-access-token') } as any,
      { get: jest.fn((key: string) => key === 'JWT_REFRESH_EXPIRATION' ? '7d' : '15m') } as any,
      {} as any,
    );

    const result = await service.verifyLoginOtp('parent-challenge-1', '123456');

    expect(result.user.role).toBe('PARENT');
    expect(result.accessToken).toBe('parent-access-token');
    expect(prisma.user.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'parent-1' },
      data: expect.objectContaining({ emailVerified: true }),
    }));
  });

  it('allows an active parent to refresh an existing session', async () => {
    const prisma = {
      refreshToken: {
        findUnique: jest.fn().mockResolvedValue({
          id: 'parent-refresh-1',
          revokedAt: null,
          expiresAt: new Date(Date.now() + 60000),
          user: {
            id: 'parent-1',
            email: 'parent@example.com',
            role: 'PARENT',
            schoolId: 'school-1',
            isActive: true,
            school: {
              isActive: true,
              subscription: {
                status: 'ACTIVE',
                endDate: new Date(Date.now() + 86400000),
              },
            },
          },
        }),
        update: jest.fn().mockResolvedValue({}),
        create: jest.fn().mockResolvedValue({}),
      },
    };
    const service = new AuthService(
      prisma as any,
      { sign: jest.fn().mockReturnValue('refreshed-access-token') } as any,
      { get: jest.fn((key: string) => key === 'JWT_REFRESH_EXPIRATION' ? '7d' : '15m') } as any,
      {} as any,
    );

    await expect(service.refreshToken('parent-refresh-token')).resolves.toEqual(
      expect.objectContaining({ accessToken: 'refreshed-access-token' }),
    );
    expect(prisma.refreshToken.update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 'parent-refresh-1' },
    }));
  });
});
