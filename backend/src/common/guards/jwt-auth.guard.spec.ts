import { ExecutionContext, ForbiddenException, UnauthorizedException } from '@nestjs/common';

jest.mock('@nestjs/passport', () => ({
  AuthGuard: () => class {
    canActivate() {
      return true;
    }
  },
}));

import { JwtAuthGuard } from './jwt-auth.guard';

describe('JwtAuthGuard tenant isolation', () => {
  let prisma: any;
  let guard: JwtAuthGuard;

  const makeContext = (request: any) => ({
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext);

  const makeRequest = (overrides: Record<string, unknown> = {}) => ({
    user: {
      id: 'user-1',
      schoolId: 'school-1',
      role: 'TEACHER',
      school: { slug: 'green-valley' },
    },
    originalUrl: '/api/people/students',
    headers: {
      'x-schoolos-tenant': 'green-valley',
      origin: 'https://green-valley.schoolos.click',
    },
    ...overrides,
  });

  beforeEach(() => {
    prisma = {
      school: {
        findUnique: jest.fn().mockResolvedValue({
          isActive: true,
          deletedAt: null,
          subscription: {
            id: 'subscription-1',
            status: 'ACTIVE',
            endDate: new Date(Date.now() + 86_400_000),
          },
        }),
        update: jest.fn(),
      },
      subscription: { update: jest.fn() },
      user: { updateMany: jest.fn() },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    guard = new JwtAuthGuard(prisma);
  });

  it('blocks a valid school user from sending requests to another school tenant', async () => {
    const request = makeRequest({
      headers: {
        'x-schoolos-tenant': 'city-school',
        origin: 'https://city-school.schoolos.click',
      },
    });

    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(ForbiddenException);
    expect(prisma.school.findUnique).not.toHaveBeenCalled();
  });

  it('blocks a tenant header that conflicts with the authenticated browser origin', async () => {
    const request = makeRequest({
      headers: {
        'x-schoolos-tenant': 'green-valley',
        origin: 'https://city-school.schoolos.click',
      },
    });

    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(ForbiddenException);
    expect(prisma.school.findUnique).not.toHaveBeenCalled();
  });

  it('requires a tenant context for normal school API routes', async () => {
    const request = makeRequest({
      headers: { origin: 'https://schoolos.click' },
    });

    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(
      'A school portal URL is required for this account',
    );
    expect(prisma.school.findUnique).not.toHaveBeenCalled();
  });

  it.each(['/api/auth/onboarding/status', '/api/auth/onboarding-payment'])(
    'uses the authenticated school for root-domain onboarding route %s when no tenant header is present',
    async (originalUrl) => {
      prisma.school.findUnique.mockResolvedValue({
        isActive: true,
        deletedAt: null,
        subscription: { id: 'subscription-1', status: 'PENDING', endDate: new Date(Date.now() + 86_400_000) },
      });
      const request = makeRequest({
        user: { id: 'admin-1', schoolId: 'school-1', role: 'SCHOOL_ADMIN', school: { slug: 'green-valley' } },
        originalUrl,
        headers: { origin: 'https://schoolos.click' },
      });

      await expect(guard.canActivate(makeContext(request))).resolves.toBe(true);
      expect(prisma.school.findUnique).toHaveBeenCalledWith(expect.objectContaining({
        where: { id: 'school-1' },
      }));
    },
  );

  it('still rejects onboarding requests from a different school subdomain', async () => {
    const request = makeRequest({
      user: { id: 'admin-1', schoolId: 'school-1', role: 'SCHOOL_ADMIN', school: { slug: 'green-valley' } },
      originalUrl: '/api/auth/onboarding/status',
      headers: { origin: 'https://city-school.schoolos.click' },
    });

    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(ForbiddenException);
    expect(prisma.school.findUnique).not.toHaveBeenCalled();
  });

  it('allows a school user only when JWT tenant, header, origin and active subscription agree', async () => {
    const result = await guard.canActivate(makeContext(makeRequest()));

    expect(result).toBe(true);
    expect(prisma.school.findUnique).toHaveBeenCalledWith({
      where: { id: 'school-1' },
      select: {
        isActive: true,
        deletedAt: true,
        subscription: { select: { id: true, status: true, endDate: true } },
      },
    });
  });

  it('blocks access when the school is inactive', async () => {
    prisma.school.findUnique.mockResolvedValue({
      isActive: false,
      deletedAt: null,
      subscription: { id: 'subscription-1', status: 'ACTIVE', endDate: new Date(Date.now() + 86_400_000) },
    });

    await expect(guard.canActivate(makeContext(makeRequest()))).rejects.toThrow(
      'School account is suspended or awaiting activation',
    );
  });

  it('blocks access when the school record has been deleted', async () => {
    prisma.school.findUnique.mockResolvedValue({
      isActive: true,
      deletedAt: new Date(),
      subscription: { id: 'subscription-1', status: 'ACTIVE', endDate: new Date(Date.now() + 86_400_000) },
    });

    await expect(guard.canActivate(makeContext(makeRequest()))).rejects.toThrow(
      'School account is no longer available',
    );
  });

  it('blocks access and expires accounts when the subscription has ended', async () => {
    prisma.school.findUnique.mockResolvedValue({
      isActive: true,
      deletedAt: null,
      subscription: { id: 'subscription-1', status: 'ACTIVE', endDate: new Date(Date.now() - 1_000) },
    });

    await expect(guard.canActivate(makeContext(makeRequest()))).rejects.toThrow(
      'School subscription has expired and the account is now suspended',
    );
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.subscription.update).toHaveBeenCalledWith({
      where: { id: 'subscription-1' },
      data: { status: 'EXPIRED' },
    });
    expect(prisma.school.update).toHaveBeenCalledWith({
      where: { id: 'school-1' },
      data: { isActive: false },
    });
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { schoolId: 'school-1' },
      data: { isActive: false },
    });
  });

  it('allows a pending school only on explicitly allowed onboarding paths', async () => {
    prisma.school.findUnique.mockResolvedValue({
      isActive: true,
      deletedAt: null,
      subscription: { id: 'subscription-1', status: 'PENDING', endDate: new Date(Date.now() + 86_400_000) },
    });
    const request = makeRequest({ originalUrl: '/api/auth/onboarding/status' });

    await expect(guard.canActivate(makeContext(request))).resolves.toBe(true);
  });

  it('allows an expired school admin only to reach renewal and payment recovery routes', async () => {
    prisma.school.findUnique.mockResolvedValue({
      isActive: true,
      deletedAt: null,
      subscription: { id: 'subscription-1', status: 'ACTIVE', endDate: new Date(Date.now() - 1_000) },
    });
    const request = makeRequest({
      user: { id: 'admin-1', schoolId: 'school-1', role: 'SCHOOL_ADMIN', school: { slug: 'green-valley' } },
      originalUrl: '/api/auth/onboarding/status',
    });

    await expect(guard.canActivate(makeContext(request))).resolves.toBe(true);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(prisma.user.updateMany).toHaveBeenCalledWith({
      where: { schoolId: 'school-1' },
      data: { isActive: false },
    });
  });

  it('keeps the expired school admin blocked from dashboard routes', async () => {
    prisma.school.findUnique.mockResolvedValue({
      isActive: false,
      deletedAt: null,
      subscription: { id: 'subscription-1', status: 'EXPIRED', endDate: new Date(Date.now() - 1_000) },
    });
    const request = makeRequest({
      user: { id: 'admin-1', schoolId: 'school-1', role: 'SCHOOL_ADMIN', school: { slug: 'green-valley' } },
      originalUrl: '/api/dashboard',
    });

    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(
      'School account is suspended or awaiting activation',
    );
  });

  it('rejects a school account without a schoolId', async () => {
    const request = makeRequest({
      user: { id: 'user-1', role: 'TEACHER', school: { slug: 'green-valley' } },
    });

    await expect(guard.canActivate(makeContext(request))).rejects.toThrow(UnauthorizedException);
    expect(prisma.school.findUnique).not.toHaveBeenCalled();
  });

  it('keeps Super Admin access independent from school tenant records', async () => {
    const request = makeRequest({
      user: { id: 'super-1', role: 'SUPER_ADMIN' },
      headers: {
        'x-schoolos-tenant': 'unrelated-school',
        origin: 'https://unrelated-school.schoolos.click',
      },
    });

    await expect(guard.canActivate(makeContext(request))).resolves.toBe(true);
    expect(prisma.school.findUnique).not.toHaveBeenCalled();
  });
});
