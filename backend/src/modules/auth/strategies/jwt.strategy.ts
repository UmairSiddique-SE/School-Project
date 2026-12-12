import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../../database/prisma.service';

export interface JwtPayload {
  sub: string;
  email: string;
  role: string;
  schoolId?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    private readonly configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    const secret = configService.get<string>('JWT_SECRET');
    if (!secret) {
      throw new Error('JWT_SECRET is required.');
    }
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: secret,
    });
  }

  async validate(payload: JwtPayload) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        isActive: true,
        deletedAt: true,
        mustChangePassword: true,
        schoolId: true,
        school: {
          select: {
            name: true,
            slug: true,
            isActive: true,
            subscription: {
              select: { plan: true, status: true, endDate: true },
            },
          },
        },
      },
    });

    // Platform-level accounts must obey the same account lifecycle rules as
    // school users. Previously SUPER_ADMIN returned before checking isActive,
    // allowing a disabled or soft-deleted administrator's old JWT to survive.
    if (!user || user.deletedAt) {
      throw new UnauthorizedException('User not found or inactive');
    }

    if (user.role === 'SUPER_ADMIN') {
      if (!user.isActive) throw new UnauthorizedException('User not found or inactive');
      return user;
    }

    const subscription = user.school?.subscription;
    const isPaymentPending = subscription?.status === 'PENDING';

    // During onboarding, payment submission locks the school portal. Keep
    // this narrowly scoped admin session usable so the owner can follow the
    // approval timeline; legacy inactive admin records are supported only
    // while their request and subscription are both pending.
    const pendingRequest =
      user.role === 'SCHOOL_ADMIN' && user.schoolId
        ? await this.prisma.schoolRequest.findFirst({
            where: {
              email: user.email,
              status: 'PENDING',
            },
            select: { id: true },
          })
        : null;

    const expiredAdminRecovery = Boolean(
      user.role === 'SCHOOL_ADMIN' &&
      subscription &&
      (subscription.status === 'EXPIRED' || subscription.endDate <= new Date()),
    );
    const onboardingSession = Boolean(
      (pendingRequest && isPaymentPending) || expiredAdminRecovery,
    );

    if (!user.isActive && !onboardingSession) {
      throw new UnauthorizedException('User not found or inactive');
    }

    if ((user.school && !user.school.isActive) && !onboardingSession) {
      throw new UnauthorizedException('User not found or inactive');
    }

    const now = new Date();
    const activationStatus =
      subscription?.status === 'ACTIVE' && subscription.endDate > now
        ? 'ACTIVE'
        : onboardingSession
          ? 'APPROVAL_PENDING'
          : subscription?.status === 'PENDING'
            ? 'PAYMENT_PENDING'
            : 'EXPIRED';

    return { ...user, activationStatus, plan: subscription?.plan };
  }
}
