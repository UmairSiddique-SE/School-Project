import { Prisma } from '@prisma/client';
import {
  Injectable,
  UnauthorizedException,
  ConflictException,
  BadRequestException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import * as bcrypt from 'bcryptjs';
import { PrismaService } from '../database/prisma.service';
import { MailService } from '../mail/mail.service';
import {
  LoginDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  OnboardingPaymentDto,
  UpdateProfileDto,
  ChangePasswordDto,
} from './dto/auth.dto';
import { v4 as uuidv4 } from 'uuid';
import { createHash, randomBytes, randomInt } from 'crypto';
import { JwtPayload } from './strategies/jwt.strategy';
import { parseDurationMs } from '../../config/env.config';

const DAY_MS = 24 * 60 * 60 * 1000;
const FOREVER_DATE = new Date('9999-12-31T23:59:59.999Z');

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
  ) {}

  async login(dto: LoginDto, trustedDeviceToken?: string) {
    const rawIdentifier = dto.email ? String(dto.email).trim() : '';
    const identifier = rawIdentifier.toLowerCase();
    const cleanId = identifier.replace(/[^a-z0-9]/g, '');

    const userInclude = {
      school: {
        select: {
          id: true,
          name: true,
          slug: true,
          code: true,
          isActive: true,
          subscription: {
            select: { plan: true, status: true, endDate: true },
          },
        },
      },
    };

    let targetSchoolId: string | undefined = undefined;
    if (dto.schoolSlug) {
      const sch = await this.prisma.school.findUnique({
        where: { slug: dto.schoolSlug.trim().toLowerCase() },
        select: { id: true },
      });
      if (sch) targetSchoolId = sch.id;
    }

    const requestedRole = dto.portalRole ? String(dto.portalRole).trim().toUpperCase() : null;

    let roleFilter: any = {};
    if (requestedRole === 'SUPER_ADMIN') {
      roleFilter = { role: 'SUPER_ADMIN' };
    } else if (requestedRole === 'SCHOOL_ADMIN' || requestedRole === 'ADMIN') {
      roleFilter = { role: { in: ['SCHOOL_ADMIN', 'ADMIN', 'SUPER_ADMIN', 'IT_ADMIN', 'ACCOUNTANT', 'HR_MANAGER', 'RECEPTIONIST', 'LIBRARIAN'] } };
    } else if (requestedRole === 'TEACHER') {
      roleFilter = { role: 'TEACHER' };
    } else if (requestedRole === 'STUDENT') {
      roleFilter = { role: 'STUDENT' };
    } else if (requestedRole === 'PARENT') {
      roleFilter = { role: 'PARENT' };
    } else if (requestedRole === 'IT_ADMIN') {
      roleFilter = { role: 'IT_ADMIN' };
    }

    let user: any = null;

    // 1. Direct User lookup by email/identifier respecting roleFilter
    user = await this.prisma.user.findFirst({
      where: {
        ...roleFilter,
        OR: [
          { email: { equals: rawIdentifier, mode: 'insensitive' } },
          { loginId: { equals: rawIdentifier, mode: 'insensitive' } },
          { email: { equals: `${rawIdentifier}@school.edu`, mode: 'insensitive' } },
          { email: { equals: `${cleanId}@school.edu`, mode: 'insensitive' } },
          { phone: rawIdentifier },
        ],
        ...(targetSchoolId ? { schoolId: targetSchoolId } : {}),
      },
      include: userInclude,
    });

    // Parent contact numbers live on the Parent profile rather than
    // necessarily on User.phone. Resolve them only inside an explicitly
    // selected school, and reject ambiguous matches instead of guessing.
    if (!user && (!requestedRole || requestedRole === 'PARENT') && rawIdentifier && targetSchoolId) {
      const parentPhoneDigits = rawIdentifier.replace(/\D/g, '');
      const parentPhoneCandidates = new Set<string>([rawIdentifier]);
      if (!rawIdentifier.includes('@') && parentPhoneDigits.length >= 10) {
        parentPhoneCandidates.add(parentPhoneDigits);
        if (parentPhoneDigits.length === 11 && parentPhoneDigits.startsWith('0')) {
          parentPhoneCandidates.add(`${parentPhoneDigits.slice(0, 4)}-${parentPhoneDigits.slice(4)}`);
        }
        if (parentPhoneDigits.length === 12 && parentPhoneDigits.startsWith('92')) {
          const local = `0${parentPhoneDigits.slice(2)}`;
          parentPhoneCandidates.add(local);
          parentPhoneCandidates.add(`${local.slice(0, 4)}-${local.slice(4)}`);
        }
        if (parentPhoneDigits.length === 14 && parentPhoneDigits.startsWith('0092')) {
          const local = `0${parentPhoneDigits.slice(4)}`;
          parentPhoneCandidates.add(local);
          parentPhoneCandidates.add(`${local.slice(0, 4)}-${local.slice(4)}`);
        }
      }
      const parentPhoneValues = Array.from(parentPhoneCandidates);
      const parentMatches = await this.prisma.parent.findMany({
        where: {
          schoolId: targetSchoolId,
          deletedAt: null,
          userId: { not: null },
          OR: [
            { phone: { in: parentPhoneValues } },
            { fatherMobile1: { in: parentPhoneValues } },
            { fatherMobile2: { in: parentPhoneValues } },
            { motherMobile: { in: parentPhoneValues } },
            { guardianMobile: { in: parentPhoneValues } },
          ],
        },
        select: { userId: true },
        take: 2,
      });
      if (parentMatches.length > 1) {
        throw new UnauthorizedException('This phone number matches multiple parent records. Please sign in using your registered email.');
      }
      if (parentMatches.length === 1 && parentMatches[0].userId) {
        user = await this.prisma.user.findFirst({
          where: {
            id: parentMatches[0].userId,
            schoolId: targetSchoolId,
            role: 'PARENT',
            deletedAt: null,
          },
          include: userInclude,
        });
      }
    }

    if (!user) {
      user = await this.prisma.user.findFirst({
        where: {
          ...roleFilter,
          OR: [
            { email: { equals: rawIdentifier, mode: 'insensitive' } },
            { email: { equals: `${rawIdentifier}@school.edu`, mode: 'insensitive' } },
            { email: { equals: `${cleanId}@school.edu`, mode: 'insensitive' } },
            { phone: rawIdentifier },
          ],
        },
        include: userInclude,
      });
    }

    // Login identifiers must be stable and tenant-safe. Do not authenticate by
    // display names, first names, school names/slugs, or partial numeric matches.
    // Those values are not unique credentials and can cause ambiguous or cross-tenant
    // account resolution. Supported identifiers are exact email/login IDs, phone,
    // teacher employee numbers, and student admission/B-Form numbers.
    if (!user && rawIdentifier && (requestedRole === 'SCHOOL_ADMIN' || requestedRole === 'ADMIN' || requestedRole === 'IT_ADMIN' || !requestedRole)) {
      user = await this.prisma.user.findFirst({
        where: {
          role: { in: ['SCHOOL_ADMIN', 'ADMIN', 'SUPER_ADMIN', 'IT_ADMIN', 'ACCOUNTANT', 'HR_MANAGER', 'RECEPTIONIST', 'LIBRARIAN'] },
          deletedAt: null,
          OR: [{ email: { equals: rawIdentifier, mode: 'insensitive' } }, { loginId: { equals: rawIdentifier, mode: 'insensitive' } }, { phone: rawIdentifier }],
          ...(targetSchoolId ? { schoolId: targetSchoolId } : {}),
        },
        include: userInclude,
      });
    }

    if (!user && rawIdentifier && (requestedRole === 'TEACHER' || !requestedRole)) {
      const teacher = await this.prisma.teacher.findFirst({
        where: {
          deletedAt: null,
          OR: [
            { email: { equals: rawIdentifier, mode: 'insensitive' } },
            { employeeNo: { equals: rawIdentifier, mode: 'insensitive' } },
            { phone: rawIdentifier },
          ],
          ...(targetSchoolId ? { schoolId: targetSchoolId } : {}),
        },
        select: { email: true, schoolId: true },
      });
      if (teacher?.email) {
        user = await this.prisma.user.findFirst({
          where: {
            role: 'TEACHER',
            email: { equals: teacher.email, mode: 'insensitive' },
            schoolId: teacher.schoolId,
            deletedAt: null,
          },
          include: userInclude,
        });
      }
    }

    if (!user && rawIdentifier && (requestedRole === 'STUDENT' || !requestedRole)) {
      const student = await this.prisma.student.findFirst({
        where: {
          OR: [
            { admissionNo: { equals: rawIdentifier, mode: 'insensitive' } },
            { email: { equals: rawIdentifier, mode: 'insensitive' } },
            { phone: rawIdentifier },
            { bFormNumber: rawIdentifier },
          ],
          deletedAt: null,
          ...(targetSchoolId ? { schoolId: targetSchoolId } : {}),
        },
        select: { admissionNo: true, email: true, schoolId: true },
      });

      if (student) {
        const studentEmail = student.email ||
          `${student.admissionNo.toLowerCase().replace(/[^a-z0-9]/g, '')}@school.edu`;
        user = await this.prisma.user.findFirst({
          where: {
            role: 'STUDENT',
            schoolId: student.schoolId,
            OR: [
              { email: { equals: studentEmail, mode: Prisma.QueryMode.insensitive } },
              ...(student.email ? [{ email: { equals: student.email, mode: Prisma.QueryMode.insensitive } }] : []),
            ],
            deletedAt: null,
          },
          include: userInclude,
        });
      }

      // Some existing student accounts use the generated school email directly.
      if (!user && cleanId.length >= 4) {
        user = await this.prisma.user.findFirst({
          where: {
            role: 'STUDENT',
            email: { equals: `${cleanId}@school.edu`, mode: 'insensitive' },
            ...(targetSchoolId ? { schoolId: targetSchoolId } : {}),
            deletedAt: null,
          },
          include: userInclude,
        });
      }
    }

    if (!user)
      throw new UnauthorizedException('No account found for this Login ID or email');
    if (user.deletedAt) {
      throw new UnauthorizedException('This account is no longer available.');
    }
    // A supplied school slug is an explicit tenant boundary. Never accept a
    // matching account found by a later global fallback from another school.
    if (dto.schoolSlug) {
      const requestedSlug = dto.schoolSlug.trim().toLowerCase();
      if (!user.school || user.school.slug !== requestedSlug) {
        throw new UnauthorizedException('This account does not belong to the selected school');
      }
    }

    if (requestedRole) {
      if (requestedRole === 'SUPER_ADMIN' && user.role !== 'SUPER_ADMIN') {
        throw new UnauthorizedException('This login is strictly for Super Administrators.');
      }
      if (requestedRole === 'TEACHER' && user.role !== 'TEACHER') {
        throw new UnauthorizedException('This login is strictly for Teachers. For School Admin or Student access, please switch to the correct portal.');
      }
      if (requestedRole === 'STUDENT' && user.role !== 'STUDENT') {
        throw new UnauthorizedException('This LMS login is strictly for Students. For Teacher or School Admin access, please switch to the correct portal.');
      }
      if ((requestedRole === 'SCHOOL_ADMIN' || requestedRole === 'ADMIN') && !['SCHOOL_ADMIN', 'ADMIN', 'SUPER_ADMIN', 'IT_ADMIN', 'ACCOUNTANT', 'HR_MANAGER', 'RECEPTIONIST', 'LIBRARIAN'].includes(user.role)) {
        throw new UnauthorizedException('This login is strictly for School Staff and Administrators. Teachers and Students must use their respective portals.');
      }
      if (requestedRole === 'PARENT' && user.role !== 'PARENT') {
        throw new UnauthorizedException('This login is strictly for Parents. Please use the correct portal.');
      }
      if (requestedRole === 'IT_ADMIN' && user.role !== 'IT_ADMIN') {
        throw new UnauthorizedException('This login is strictly for IT Administrators.');
      }
    }

    const pendingRequest =
      user.role === 'SCHOOL_ADMIN' && user.school
        ? await this.prisma.schoolRequest.findFirst({
            where: { email: user.email, status: 'PENDING' },
            select: { id: true },
          })
        : null;
    const subscription = user.school?.subscription;
    const isPendingOnboardingAdmin =
      Boolean(pendingRequest) && subscription?.status === 'PENDING';
    // Expired schools must still let their School Admin sign in to the
    // onboarding-only renewal screen; dashboard access remains locked by
    // activationStatus and ProtectedRoute.
    const canContinueOnboarding = user.role === 'SCHOOL_ADMIN' && Boolean(
      subscription && (
        subscription.status === 'PENDING' ||
        subscription.status === 'EXPIRED' ||
        subscription.endDate <= new Date()
      ),
    );
    const canAccessOnboarding = isPendingOnboardingAdmin || canContinueOnboarding;
    if (!user.isActive && !canAccessOnboarding) {
      throw new UnauthorizedException('This account is inactive. Contact your school administrator.');
    }
    if (user.school && !user.school.isActive && !canAccessOnboarding) {
      const schoolDetails = user.schoolId
        ? await this.prisma.school.findUnique({
            where: { id: user.schoolId },
            select: {
              id: true,
              name: true,
              slug: true,
              logoUrl: true,
              email: true,
              phone: true,
              address: true,
              city: true,
              country: true,
            },
          })
        : null;

      const activeAlert = user.schoolId
        ? await (this.prisma as any).schoolAlert.findFirst({
            where: { schoolId: user.schoolId, isActive: true },
            orderBy: { createdAt: 'desc' },
          })
        : null;

      const adminUser = user.schoolId
        ? await this.prisma.user.findFirst({
            where: { schoolId: user.schoolId, role: 'SCHOOL_ADMIN', deletedAt: null },
            select: { name: true, email: true, phone: true },
          })
        : null;

      throw new HttpException(
        {
          statusCode: 403,
          message: activeAlert?.message || 'This school portal is temporarily offline or suspended.',
          isSchoolOffline: true,
          school: schoolDetails || {
            name: user.school.name,
            slug: user.school.slug,
          },
          adminContact: {
            name: adminUser?.name || 'School Administration',
            email: adminUser?.email || schoolDetails?.email || 'admin@schoolos.click',
            phone: adminUser?.phone || schoolDetails?.phone || '+92 300 0000000',
            address: schoolDetails?.address || (schoolDetails?.city ? `${schoolDetails.city}, Pakistan` : 'Campus Address'),
          },
          notice: activeAlert || {
            type: 'SUSPENSION',
            title: 'School Portal Offline',
            message: 'This school portal is currently offline by platform administration.',
          },
        },
        HttpStatus.FORBIDDEN,
      );
    }
    if (!(await bcrypt.compare(dto.password, user.passwordHash)))
      throw new UnauthorizedException('Invalid Login ID or password');
    // Parent accounts are created by the school. On their first sign-in,
    // the password plus the emailed login OTP verifies ownership of the
    // registered email. Synthetic phone-based addresses cannot receive OTPs.
    const parentEmail = user.email.toLowerCase();
    const isSyntheticParentEmail =
      parentEmail.endsWith('@parent.edu') ||
      /_parent@school\.edu\.pk$/.test(parentEmail);
    if (user.role === 'PARENT' && isSyntheticParentEmail) {
      throw new BadRequestException('Your school has not added a deliverable parent email address. Please ask the school to update your contact email before signing in.');
    }
    if (!user.emailVerified && user.role !== 'PARENT') {
      throw new UnauthorizedException('Please verify your email before signing in');
    }

    if (
      subscription &&
      subscription.status !== 'PENDING' &&
      (subscription.status === 'EXPIRED' || subscription.endDate < new Date()) &&
      !canAccessOnboarding
    )
      throw new UnauthorizedException(
        'Your subscription has expired. Please renew your plan.',
      );

    // Password is valid. Require a second factor unless this browser presents
    // a valid, unexpired HttpOnly trusted-device cookie issued after email OTP.
    const trustedDeviceHash = trustedDeviceToken
      ? createHash('sha256').update(trustedDeviceToken).digest('hex')
      : null;
    const trustedDevice = trustedDeviceHash
      ? await this.prisma.trustedDevice.findFirst({
          where: {
            userId: user.id,
            tokenHash: trustedDeviceHash,
            expiresAt: { gt: new Date() },
          },
        })
      : null;

    const skipDeviceOtp = user.role === 'STUDENT' || user.role === 'TEACHER';
    if (!skipDeviceOtp && !trustedDevice) {
      const otp = String(randomInt(100000, 1000000));
      const challengeId = uuidv4();
      await this.prisma.loginOtpChallenge.updateMany({
        where: { userId: user.id, usedAt: null },
        data: { usedAt: new Date() },
      });
      await this.prisma.loginOtpChallenge.create({
        data: {
          id: challengeId,
          userId: user.id,
          otpHash: await bcrypt.hash(otp, 10),
          expiresAt: new Date(Date.now() + 10 * 60 * 1000),
        },
      });
      const sent = await this.mailService.sendLoginOtp(user.email, otp);
      if (!sent) {
        await this.prisma.loginOtpChallenge.update({
          where: { id: challengeId },
          data: { usedAt: new Date() },
        });
        throw new BadRequestException('We could not send a sign-in code. Please try again shortly.');
      }
      return {
        verificationRequired: true,
        loginChallengeId: challengeId,
        email: user.email.replace(/^(.)([^@]*)(@.*)$/, '$1••••$3'),
        message: 'A verification code was sent to your registered email.',
      };
    }
    if (trustedDevice) {
      await this.prisma.trustedDevice.update({
        where: { id: trustedDevice.id },
        data: { lastUsedAt: new Date() },
      });
    }
    const now = new Date();
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: now },
    });
    const tokens = await this.generateTokens(
      user.id,
      user.email,
      user.role,
      user.schoolId ?? undefined,
    );
    const activationStatus = user.school
      ? subscription?.status === 'ACTIVE' && subscription.endDate > now
        ? 'ACTIVE'
        : ['STUDENT', 'TEACHER', 'IT_ADMIN', 'ACCOUNTANT', 'HR_MANAGER', 'RECEPTIONIST', 'LIBRARIAN'].includes(user.role) && user.school.isActive
          ? 'ACTIVE'
          : 'PAYMENT_PENDING'
      : 'ACTIVE';
    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        loginId: user.loginId || undefined,
        role: user.role,
        schoolId: user.schoolId,
        schoolName: user.school?.name,
        schoolSlug: user.school?.slug,
        activationStatus,
        plan: subscription?.plan,
        mustChangePassword: user.mustChangePassword,
        phone: user.phone,
        lastLoginAt: now,
      },
      ...tokens,
    };
  }

  async verifyLoginOtp(challengeId: string, submittedOtp: string) {
    const challenge = await this.prisma.loginOtpChallenge.findUnique({
      where: { id: challengeId },
      include: {
        user: {
          include: {
            school: {
              select: {
                id: true,
                name: true,
                slug: true,
                code: true,
                isActive: true,
                subscription: { select: { plan: true, status: true, endDate: true } },
              },
            },
          },
        },
      },
    });
    if (!challenge || challenge.usedAt || challenge.expiresAt <= new Date()) {
      throw new UnauthorizedException('This sign-in code has expired. Please sign in again.');
    }
    // Claim one of the five allowed attempts atomically. A conditional
    // UPDATE prevents concurrent requests from overwriting a stale counter.
    // The fifth attempt is still allowed to succeed, but the challenge is
    // consumed regardless of whether that final code is correct.
    const attemptRows = await this.prisma.$queryRaw<Array<{ attempts: number }>>`
      UPDATE "LoginOtpChallenge"
      SET "attempts" = "attempts" + 1,
          "usedAt" = CASE
            WHEN "attempts" + 1 >= 5 THEN CURRENT_TIMESTAMP
            ELSE "usedAt"
          END
      WHERE "id" = ${challenge.id}
        AND "usedAt" IS NULL
        AND "expiresAt" > CURRENT_TIMESTAMP
        AND "attempts" < 5
      RETURNING "attempts"
    `;
    if (!attemptRows.length) {
      throw new UnauthorizedException(
        'Too many incorrect codes. Please sign in again.',
      );
    }
    const attempts = attemptRows[0].attempts;
    if (!(await bcrypt.compare(String(submittedOtp).trim(), challenge.otpHash))) {
      throw new UnauthorizedException(
        attempts >= 5 ? 'Too many incorrect codes. Please sign in again.' : 'Incorrect verification code.',
      );
    }
    if (challenge.user.deletedAt) {
      throw new UnauthorizedException('This account is no longer available.');
    }
    const subscription = challenge.user.school?.subscription;
    const pendingSchoolRequest =
      challenge.user.role === 'SCHOOL_ADMIN' && challenge.user.schoolId
        ? await this.prisma.schoolRequest.findFirst({
            where: { email: challenge.user.email, status: 'PENDING' },
            select: { id: true },
          })
        : null;
    const isAwaitingSchoolApproval =
      Boolean(pendingSchoolRequest) && subscription?.status === 'PENDING';
    const canContinueOnboarding = challenge.user.role === 'SCHOOL_ADMIN' && Boolean(
      subscription && (
        subscription.status === 'PENDING' ||
        subscription.status === 'EXPIRED' ||
        subscription.endDate <= new Date()
      ),
    );
    const canAccessOnboarding = isAwaitingSchoolApproval || canContinueOnboarding;
    if (
      (!challenge.user.emailVerified && challenge.user.role !== 'PARENT') ||
      (!challenge.user.isActive && !canAccessOnboarding)
    ) {
      throw new UnauthorizedException('This account is not active for sign-in.');
    }
    if (
      challenge.user.school &&
      !challenge.user.school.isActive &&
      !canAccessOnboarding
    ) {
      throw new UnauthorizedException('This school portal is currently unavailable.');
    }
    if (
      subscription &&
      subscription.status !== 'PENDING' &&
      (subscription.status === 'EXPIRED' || subscription.endDate < new Date()) &&
      !canAccessOnboarding
    ) {
      throw new UnauthorizedException('Your subscription has expired. Please renew your plan.');
    }

    const now = new Date();
    await this.prisma.loginOtpChallenge.update({
      where: { id: challenge.id },
      data: { usedAt: now },
    });
    const trustedDeviceToken = randomBytes(32).toString('hex');
    await this.prisma.trustedDevice.create({
      data: {
        userId: challenge.userId,
        tokenHash: createHash('sha256').update(trustedDeviceToken).digest('hex'),
        expiresAt: new Date(now.getTime() + 30 * DAY_MS),
        lastUsedAt: now,
      },
    });
    await this.prisma.user.update({
      where: { id: challenge.userId },
      data: {
        lastLoginAt: now,
        ...(challenge.user.role === 'PARENT' ? { emailVerified: true } : {}),
      },
    });
    const tokens = await this.generateTokens(
      challenge.user.id,
      challenge.user.email,
      challenge.user.role,
      challenge.user.schoolId ?? undefined,
    );
    const activationStatus = challenge.user.school
      ? subscription?.status === 'ACTIVE' && subscription.endDate > now
        ? 'ACTIVE'
        : ['STUDENT', 'TEACHER', 'IT_ADMIN', 'ACCOUNTANT', 'HR_MANAGER', 'RECEPTIONIST', 'LIBRARIAN'].includes(challenge.user.role) && challenge.user.school.isActive
          ? 'ACTIVE'
          : 'PAYMENT_PENDING'
      : 'ACTIVE';
    return {
      user: {
        id: challenge.user.id,
        name: challenge.user.name,
        email: challenge.user.email,
        loginId: challenge.user.loginId || undefined,
        role: challenge.user.role,
        schoolId: challenge.user.schoolId,
        schoolName: challenge.user.school?.name,
        schoolSlug: challenge.user.school?.slug,
        activationStatus,
        plan: subscription?.plan,
        phone: challenge.user.phone,
        lastLoginAt: now,
      },
      trustedDeviceToken,
      ...tokens,
    };
  }

  async refreshToken(token: string) {
    const stored = await this.prisma.refreshToken.findUnique({
      where: { token },
      include: {
        user: {
          include: {
            school: {
              select: {
                isActive: true,
                subscription: { select: { status: true, endDate: true } },
              },
            },
          },
        },
      },
    });
    if (!stored || stored.revokedAt || stored.expiresAt < new Date())
      throw new UnauthorizedException('Invalid or expired refresh token');
    if (stored.user.role === 'PARENT')
      throw new UnauthorizedException(
        'Parent accounts do not have portal login access',
      );
    const subscription = stored.user.school?.subscription;
    const expired =
      subscription &&
      subscription.status !== 'PENDING' &&
      (subscription.status === 'EXPIRED' || subscription.endDate < new Date());
    const onboardingSession = Boolean(
      stored.user.role === 'SCHOOL_ADMIN' &&
      subscription &&
      (
        subscription.status === 'PENDING' ||
        subscription.status === 'EXPIRED' ||
        subscription.endDate <= new Date()
      ),
    );
    const inactiveAccount = !stored.user.isActive;
    const inactiveSchool = Boolean(
      stored.user.school && !stored.user.school.isActive,
    );
    if ((inactiveAccount || inactiveSchool || expired) && !onboardingSession)
      throw new UnauthorizedException('Account or subscription is inactive');
    await this.prisma.refreshToken.update({
      where: { id: stored.id },
      data: { revokedAt: new Date() },
    });
    return this.generateTokens(
      stored.user.id,
      stored.user.email,
      stored.user.role,
      stored.user.schoolId ?? undefined,
    );
  }

  async logout(token: string) {
    await this.prisma.refreshToken.updateMany({
      where: { token, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    return { message: 'Logged out successfully' };
  }
  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email.trim().toLowerCase() },
    });
    if (!user)
      return { message: 'If that email exists, a reset link has been sent' };
    if (user.role === 'PARENT')
      return { message: 'If that email exists, a reset link has been sent' };
    const token = uuidv4();
    await this.prisma.passwordResetToken.create({
      data: {
        userId: user.id,
        token,
        expiresAt: new Date(Date.now() + 60 * 60 * 1000),
      },
    });
    await this.mailService.sendPasswordReset(user.email, token);
    return { message: 'If that email exists, a reset link has been sent' };
  }
  async resetPassword(dto: ResetPasswordDto) {
    const record = await this.prisma.passwordResetToken.findUnique({
      where: { token: dto.token },
    });
    if (!record || record.expiresAt < new Date() || record.usedAt)
      throw new BadRequestException('Invalid or expired reset token');
    const passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: record.userId },
        data: { passwordHash },
      }),
      this.prisma.passwordResetToken.update({
        where: { id: record.id },
        data: { usedAt: new Date() },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: record.userId, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      this.prisma.trustedDevice.deleteMany({ where: { userId: record.userId } }),
      this.prisma.loginOtpChallenge.updateMany({
        where: { userId: record.userId, usedAt: null },
        data: { usedAt: new Date() },
      }),
    ]);
    return { message: 'Password reset successfully' };
  }

  async submitOnboardingPayment(
    dto: OnboardingPaymentDto,
    user: Pick<JwtPayload, 'schoolId' | 'role'>,
  ) {
    if (user.schoolId !== dto.schoolId || user.role !== 'SCHOOL_ADMIN')
      throw new UnauthorizedException(
        'You can only submit payment for your school',
      );
    const paymentReference = dto.reference?.trim();
    if (!paymentReference && !dto.screenshotUrl?.trim())
      throw new BadRequestException(
        'A real transaction reference or payment screenshot is required before submitting payment.',
      );
    if (paymentReference && /^EDU-\d{8}$/i.test(paymentReference) && !dto.screenshotUrl?.trim())
      throw new BadRequestException(
        'The generated placeholder reference is not valid. Enter the transaction ID from your payment receipt.',
      );
    const school = await this.prisma.school.findUnique({
      where: { id: dto.schoolId },
      include: { subscription: true },
    });
    if (!school) throw new BadRequestException('School account not found');
    const publicPlanKey = String(dto.plan || 'PROFESSIONAL').trim().toUpperCase();
    if (!['PROFESSIONAL', 'PREMIUM'].includes(publicPlanKey))
      throw new BadRequestException('Choose a paid SchoolOS plan before submitting payment.');
    const plan = await this.prisma.platformPlan.findUnique({ where: { planKey: publicPlanKey } });
    if (!plan || !plan.isActive)
      throw new BadRequestException('The selected subscription plan is unavailable');
    // Allow an expired Free Trial school to upgrade to either paid plan.
    // The chosen paid plan is applied to the pending subscription below and
    // becomes active only after payment review is approved.
    if (Number(plan.price) <= 0)
      throw new BadRequestException(
        'This plan does not require a payment submission',
      );
    const allowedMethods = new Set(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'CARD', 'ONLINE', 'JAZZCASH', 'EASYPAISA']);
    const method = String(dto.method || '').trim().toUpperCase();
    if (!allowedMethods.has(method))
      throw new BadRequestException('Invalid payment method');
    const amount = dto.amount == null ? Number(plan.price) : Number(dto.amount);
    if (!Number.isFinite(amount) || amount !== Number(plan.price))
      throw new BadRequestException(
        `Payment amount must exactly match the ${plan.name} plan price`,
      );
    if (dto.screenshotUrl && dto.screenshotUrl.length > 2_800_000)
      throw new BadRequestException(
        'Payment screenshot must be 2 MB or smaller',
      );
    const payment = await this.prisma.$transaction(async (tx) => {
      // Serialize onboarding payment submissions for this school. Without a
      // row lock, two concurrent transactions can both observe no pending
      // payment and create duplicate review records.
      await tx.$queryRaw<Array<{ id: string }>>`
        SELECT "id"
        FROM "School"
        WHERE "id" = ${dto.schoolId}
        FOR UPDATE
      `;

      const pendingPayment = await tx.onboardingPayment.findFirst({
        where: { schoolId: dto.schoolId, status: 'PENDING' },
        select: { id: true },
      });
      if (pendingPayment)
        throw new ConflictException(
          'A payment is already pending review for this school',
        );
      const payment = await tx.onboardingPayment.create({
        data: {
          schoolId: dto.schoolId,
          plan: plan.planKey,
          amount: plan.price,
          method,
          reference: dto.reference?.trim() || null,
          screenshotUrl: dto.screenshotUrl || null,
        },
      });
      const now = new Date();
      const currentSubscription = school.subscription;
      const activeUnexpired =
        school.isActive &&
        currentSubscription?.status === 'ACTIVE' &&
        currentSubscription.endDate > now;
      if (!activeUnexpired)
        await tx.subscription.update({
          where: { schoolId: dto.schoolId },
          data: {
            plan: plan.planKey,
            amount: plan.price,
            currency: plan.currency,
            status: 'PENDING',
          },
        });
      if (!activeUnexpired) {
        await tx.school.update({
          where: { id: dto.schoolId },
          data: { isActive: false },
        });
        const schoolUsers = await tx.user.findMany({
          where: { schoolId: dto.schoolId },
          select: { id: true },
        });
        await tx.refreshToken.updateMany({
          where: {
            userId: { in: schoolUsers.map((u) => u.id) },
            revokedAt: null,
          },
          data: { revokedAt: now },
        });
      }
      return payment;
    });
    let confirmationEmailSent = false;
    try {
      const admin = await this.prisma.user.findFirst({ where: { schoolId: dto.schoolId, role: 'SCHOOL_ADMIN', deletedAt: null }, select: { email: true, name: true } });
      if (admin?.email) {
        await this.mailService.sendPaymentSubmitted(admin.email, admin.name, school.name, Number(plan.price), plan.name);
        confirmationEmailSent = true;
      }
    } catch {
      // Payment remains safely recorded even if the email provider is temporarily unavailable.
    }
    // Notify platform Super Admins when a school submits a paid-plan payment.
    let platformAlertEmailsSent = 0;
    try {
      const recipients = await this.prisma.user.findMany({
        where: { role: 'SUPER_ADMIN', isActive: true, deletedAt: null },
        select: { email: true },
      });
      const dashboardUrl = (this.configService.get<string>('FRONTEND_URL') || 'https://schoolos.click').replace(/\/+$/, '') + '/admin';
      const alerts = await Promise.allSettled(recipients.filter((admin) => admin.email).map((admin) =>
        this.mailService.sendPlatformAdminAlert(
          admin.email,
          'SchoolOS — New payment submitted',
          school.name,
          `A school submitted a payment for ${plan.name}. Amount: PKR ${Number(plan.price).toLocaleString('en-PK')}. Method: ${method}. Reference: ${payment.reference || 'See uploaded proof in dashboard'}.`,
          dashboardUrl,
        ),
      ));
      platformAlertEmailsSent = alerts.filter((result) => result.status === 'fulfilled').length;
    } catch {
      // Payment remains recorded even if platform alert delivery fails.
    }
    return { ...payment, confirmationEmailSent, platformAlertEmailsSent };
  }

  async getCurrentUser(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        name: true,
        email: true,
        loginId: true,
        role: true,
        phone: true,
        schoolId: true,
        lastLoginAt: true,
        mustChangePassword: true,
        isActive: true,
        emailVerified: true,
        school: {
          select: {
            name: true,
            slug: true,
            isActive: true,
            subscription: { select: { plan: true, status: true, endDate: true } },
          },
        },
      },
    });
    if (!user || !user.isActive)
      throw new UnauthorizedException('User account is unavailable');

    const subscription = user.school?.subscription;
    const now = new Date();
    const activationStatus = user.school
      ? subscription?.status === 'ACTIVE' && subscription.endDate > now
        ? 'ACTIVE'
        : 'PAYMENT_PENDING'
      : 'ACTIVE';

    return {
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        loginId: user.loginId || undefined,
        role: user.role,
        phone: user.phone,
        schoolId: user.schoolId,
        schoolName: user.school?.name,
        schoolSlug: user.school?.slug,
        activationStatus,
        plan: subscription?.plan,
        mustChangePassword: user.mustChangePassword,
        lastLoginAt: user.lastLoginAt,
      },
    };
  }
  async updateProfile(userId: string, dto: UpdateProfileDto) {
    return this.prisma.user.update({
      where: { id: userId },
      data: { name: dto.name.trim(), phone: dto.phone?.trim() || null },
      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        phone: true,
        schoolId: true,
        lastLoginAt: true,
      },
    });
  }
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({ where: { id: userId } });
    if (
      !user ||
      !(await bcrypt.compare(dto.currentPassword, user.passwordHash))
    )
      throw new UnauthorizedException('Current password is incorrect');
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await bcrypt.hash(dto.newPassword, 12), mustChangePassword: false },
    });
    await this.prisma.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    await this.prisma.trustedDevice.deleteMany({ where: { userId } });
    await this.prisma.loginOtpChallenge.updateMany({
      where: { userId, usedAt: null },
      data: { usedAt: new Date() },
    });
    return { message: 'Password changed successfully. Please sign in again.' };
  }
  private calculateEndDate(start: Date, period: string): Date {
    const normalized = (period || '')
      .trim()
      .toLowerCase()
      .replace(/[_-]+/g, ' ');
    if (!normalized)
      throw new BadRequestException(
        'Subscription plan period is not configured',
      );
    if (
      normalized === 'forever' ||
      normalized === 'unlimited' ||
      normalized.includes('forever')
    )
      return new Date(FOREVER_DATE);
    if (normalized.includes('trial'))
      return new Date(start.getTime() + 3 * DAY_MS);
    if (
      /^(per\s+)?month(ly)?$/.test(normalized) ||
      normalized === 'per month'
    ) {
      const end = new Date(start);
      end.setMonth(end.getMonth() + 1);
      return end;
    }
    const monthMatch = normalized.match(/(?:every\s+|per\s+)?(\d+)\s*months?/);
    if (monthMatch) {
      const end = new Date(start);
      end.setMonth(end.getMonth() + Number(monthMatch[1]));
      return end;
    }
    if (/^(per\s+)?day(s)?$/.test(normalized))
      return new Date(start.getTime() + DAY_MS);
    const dayMatch = normalized.match(/(?:every\s+|per\s+)?(\d+)\s*days?/);
    if (dayMatch)
      return new Date(start.getTime() + Number(dayMatch[1]) * DAY_MS);
    if (
      /^(per\s+)?year(ly|ly)?$/.test(normalized) ||
      normalized === 'annual' ||
      normalized === 'per year'
    ) {
      const end = new Date(start);
      end.setFullYear(end.getFullYear() + 1);
      return end;
    }
    const yearMatch = normalized.match(/(?:every\s+|per\s+)?(\d+)\s*years?/);
    if (yearMatch) {
      const end = new Date(start);
      end.setFullYear(end.getFullYear() + Number(yearMatch[1]));
      return end;
    }
    throw new BadRequestException(`Unsupported subscription period: ${period}`);
  }
  private async generateTokens(
    userId: string,
    email: string,
    role: string,
    schoolId?: string,
  ) {
    const payload = { sub: userId, email, role, schoolId };
    const accessToken = this.jwtService.sign(payload, {
      expiresIn: this.configService.get('JWT_EXPIRATION') || '15m',
    });
    const refreshToken = uuidv4();
    const expiresAt = new Date(
      Date.now() + parseDurationMs(this.configService.get('JWT_REFRESH_EXPIRATION'), '7d'),
    );
    await this.prisma.refreshToken.create({
      data: { token: refreshToken, userId, expiresAt },
    });
    return { accessToken, refreshToken };
  }
}
