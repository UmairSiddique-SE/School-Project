import { ExecutionContext, ForbiddenException } from '@nestjs/common';

jest.mock('@nestjs/passport', () => ({
  AuthGuard: () => class {
    canActivate() {
      return true;
    }
  },
}));

import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';

describe('JwtAuthGuard student first-login password enforcement', () => {
  let prisma: any;
  let guard: JwtAuthGuard;

  const context = (path: string, mustChangePassword = true) => ({
    switchToHttp: () => ({
      getRequest: () => ({
        user: {
          id: 'student-user-1',
          schoolId: 'school-1',
          role: 'STUDENT',
          mustChangePassword,
          school: { slug: 'green-valley' },
        },
        originalUrl: path,
        headers: {
          'x-schoolos-tenant': 'green-valley',
          origin: 'https://green-valley.schoolos.click',
        },
      }),
    }),
  } as unknown as ExecutionContext);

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
      },
      user: { updateMany: jest.fn() },
      subscription: { update: jest.fn() },
      $transaction: jest.fn().mockResolvedValue([]),
    };
    guard = new JwtAuthGuard(prisma);
  });

  it('blocks student portal APIs until the temporary password is changed', async () => {
    await expect(guard.canActivate(context('/api/people/students'))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('allows the authenticated student to change the temporary password', async () => {
    await expect(guard.canActivate(context('/api/auth/change-password'))).resolves.toBe(true);
  });

  it('allows the student portal after the forced password change is complete', async () => {
    await expect(guard.canActivate(context('/api/people/students', false))).resolves.toBe(true);
  });
});
