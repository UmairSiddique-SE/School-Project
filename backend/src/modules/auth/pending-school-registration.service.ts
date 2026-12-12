import { generateSchoolCode } from './school-code.util';
import { BadRequestException, ConflictException, Injectable } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { randomInt } from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { PrismaService } from '../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { RegisterSchoolDto } from './dto/auth.dto';
import { parseDurationMs } from '../../config/env.config';
import { isReservedSchoolSubdomain } from '../../common/utils/tenant-origin';

const DAY_MS = 24 * 60 * 60 * 1000;
const OTP_TTL_MS = 30 * 60 * 1000;
const FOREVER_DATE = new Date('9999-12-31T23:59:59.999Z');

type PendingRow = {
  id: string;
  schoolName: string;
  schoolSlug: string;
  schoolCode: string | null;
  schoolType: string;
  logoUrl: string;
  schoolAddress: string;
  schoolPhone: string;
  country: string;
  city: string;
  adminName: string;
  adminEmail: string;
  adminPhone: string;
  passwordHash: string;
  requestedPlan: string;
  otp: string;
  otpExpiresAt: Date;
  otpLastSentAt: Date | null;
  verifiedAt: Date | null;
  otpAttempts: number;
  updatedAt: Date;
};

@Injectable()
export class PendingSchoolRegistrationService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
  ) {}

  private endDate(start: Date, period: string) {
    const normalized = (period || '').trim().toLowerCase();
    if (normalized.includes('trial') && !/\d+\s*days?/.test(normalized)) {
      return new Date(start.getTime() + DAY_MS);
    }
    const days = normalized.match(/(\d+)\s*days?/);
    if (days) return new Date(start.getTime() + Number(days[1]) * DAY_MS);
    if (normalized.includes('forever') || normalized.includes('unlimited')) {
      return new Date(FOREVER_DATE);
    }
    const months = normalized.match(/(\d+)\s*months?/);
    if (months) {
      const end = new Date(start);
      end.setMonth(end.getMonth() + Number(months[1]));
      return end;
    }
    const end = new Date(start);
    end.setMonth(end.getMonth() + 1);
    return end;
  }

  private normalizeOtp(value: unknown): string {
    return String(value ?? '').replace(/\s/g, '').trim();
  }

  private async findPending(id: string) {
    const rows = await this.prisma.$queryRaw<PendingRow[]>`
      SELECT "id", "schoolName", "schoolSlug", "schoolCode", "schoolType", "logoUrl",
             "schoolAddress", "schoolPhone", "country", "city", "adminName",
             "adminEmail", "adminPhone", "passwordHash", "requestedPlan",
             "otp", "otpExpiresAt", "otpLastSentAt", "verifiedAt", "otpAttempts", "updatedAt"
      FROM "PendingSchoolRegistration"
      WHERE "id" = ${id}
      LIMIT 1
    `;
    return rows[0] || null;
  }

  async register(dto: RegisterSchoolDto) {
    const requestedSchoolSlug = dto.schoolSlug.trim().toLowerCase();
    if (isReservedSchoolSubdomain(requestedSchoolSlug)) {
      throw new BadRequestException('This school URL is reserved by SchoolOS. Please choose a different subdomain.');
    }
    const schoolAddress = dto.schoolAddress.trim();
    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(schoolAddress)) {
      throw new BadRequestException('School address cannot be an email address. Please enter the physical campus address.');
    }
    const adminEmail = dto.adminEmail.trim().toLowerCase();
    const editingSessionId = dto.verificationUserId?.trim() || undefined;
    const requestedPlan = String(dto.requestedPlan || 'FREE_TRIAL').trim().toUpperCase();
    if (!['FREE_TRIAL', 'PROFESSIONAL', 'PREMIUM'].includes(requestedPlan)) {
      throw new BadRequestException('Please select a valid SchoolOS subscription plan.');
    }
    const planKey = requestedPlan;

    const plan = await this.prisma.platformPlan.findUnique({
      where: { planKey },
    });
    if (!plan || !plan.isActive) {
      throw new BadRequestException('Selected subscription plan is unavailable');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: adminEmail },
      select: { id: true },
    });
    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    // A requested tenant URL must be explicit and predictable. Never silently
    // assign a different URL: the applicant may have already shared the chosen
    // address, and suffixing it can create a tenant they did not request.
    const [existingSchool, existingPending] = await Promise.all([
      this.prisma.school.findUnique({
        where: { slug: requestedSchoolSlug },
        select: { id: true },
      }),
      this.prisma.pendingSchoolRegistration.findUnique({
        where: { schoolSlug: requestedSchoolSlug },
        select: { id: true, adminEmail: true },
      }),
    ]);
    if (existingSchool) {
      throw new ConflictException(
        'This school URL is already in use. Please choose a different subdomain.',
      );
    }
    if (existingPending && existingPending.id !== editingSessionId) {
      if (String(existingPending.adminEmail || '').toLowerCase() === adminEmail) {
        return this.resend(existingPending.id);
      }
      throw new ConflictException(
        'This school URL is already in use. Please choose a different subdomain.',
      );
    }

    if (!editingSessionId) {
      const existingPendingEmail = await this.prisma.pendingSchoolRegistration.findFirst({
        where: { adminEmail },
        select: { id: true, schoolSlug: true },
      });
      if (existingPendingEmail) {
        throw new ConflictException(
          'An unfinished registration already uses this email. Please continue that registration or use its Resend Code option.',
        );
      }
    }
    const schoolSlug = requestedSchoolSlug;
    const schoolCode = dto.schoolCode?.trim().toUpperCase() || generateSchoolCode(dto.schoolName);

    const passwordHash = await bcrypt.hash(dto.adminPassword, 12);
    const otp = String(randomInt(100000, 1000000));
    const otpHash = await bcrypt.hash(otp, 10);
    const now = new Date();
    const otpExpiresAt = new Date(now.getTime() + OTP_TTL_MS);

    if (editingSessionId) {
      const ownedSession = await this.findPending(editingSessionId);
      if (ownedSession && !ownedSession.verifiedAt) {
        const emailSent = await this.mailService.sendEmailVerification(adminEmail, otp);
        if (!emailSent) {
          throw new BadRequestException(
            'We could not send the verification email. Please check the mail configuration and try again.',
          );
        }

        // Remove any other unfinished pending row holding the target email before updating.
        await this.prisma.$executeRaw`
          DELETE FROM "PendingSchoolRegistration"
          WHERE "adminEmail" = ${adminEmail} AND "id" <> ${editingSessionId}
        `;

        await this.prisma.$executeRaw`
          UPDATE "PendingSchoolRegistration"
          SET "schoolName" = ${dto.schoolName.trim()},
              "schoolSlug" = ${schoolSlug},
              "schoolCode" = ${schoolCode},
              "schoolType" = ${dto.schoolType},
              "logoUrl" = ${dto.logoUrl},
              "schoolAddress" = ${schoolAddress},
              "schoolPhone" = ${dto.schoolPhone},
              "country" = ${dto.country},
              "city" = ${dto.city},
              "adminName" = ${dto.adminName.trim()},
              "adminEmail" = ${adminEmail},
              "adminPhone" = ${dto.adminPhone},
              "passwordHash" = ${passwordHash},
              "requestedPlan" = ${planKey},
              "otp" = ${otpHash},
              "otpExpiresAt" = ${otpExpiresAt},
              "otpLastSentAt" = ${now},
              "otpAttempts" = 0,
              "verifiedAt" = NULL,
              "updatedAt" = CURRENT_TIMESTAMP
          WHERE "id" = ${editingSessionId} AND "verifiedAt" IS NULL
        `;

        return {
          message: 'School registration updated. Verify your email to continue.',
          verificationRequired: true,
          verificationUserId: editingSessionId,
          schoolSlug,
          email: adminEmail,
        };
      }
      if (existingPending) {
        throw new ConflictException(
          'This school URL is already in use. Please choose a different subdomain.',
        );
      }
    }

    const id = uuidv4();

    try {
      await this.prisma.$executeRaw`
      INSERT INTO "PendingSchoolRegistration"
        ("id", "schoolName", "schoolSlug", "schoolCode", "schoolType", "logoUrl",
         "schoolAddress", "schoolPhone", "country", "city", "adminName",
         "adminEmail", "adminPhone", "passwordHash", "requestedPlan",
         "otp", "otpExpiresAt", "otpLastSentAt")
      VALUES
        (${id}, ${dto.schoolName.trim()}, ${schoolSlug}, ${schoolCode}, ${dto.schoolType},
         ${dto.logoUrl}, ${schoolAddress}, ${dto.schoolPhone}, ${dto.country},
         ${dto.city}, ${dto.adminName.trim()}, ${adminEmail}, ${dto.adminPhone},
         ${passwordHash}, ${planKey}, ${otpHash}, ${otpExpiresAt}, ${now})
      `;
    } catch (error) {
      // A concurrent retry may create the same email session after the
      // preflight lookup. Convert the unique-key race into a usable response.
      const pendingForEmail = await this.prisma.pendingSchoolRegistration.findFirst({
        where: { adminEmail },
        select: { id: true, schoolSlug: true },
      });
      if (pendingForEmail?.schoolSlug === schoolSlug) {
        return this.resend(pendingForEmail.id);
      }
      if (pendingForEmail) {
        throw new ConflictException(
          'An unfinished registration already uses this email. Please continue that registration or use its Resend Code option.',
        );
      }
      throw error;
    }

    const pending = await this.prisma.$queryRaw<PendingRow[]>`
      SELECT "id", "schoolName", "schoolSlug", "schoolCode", "schoolType", "logoUrl",
             "schoolAddress", "schoolPhone", "country", "city", "adminName",
             "adminEmail", "adminPhone", "passwordHash", "requestedPlan",
             "otp", "otpExpiresAt", "otpLastSentAt", "verifiedAt", "otpAttempts", "updatedAt"
      FROM "PendingSchoolRegistration"
      WHERE "schoolSlug" = ${schoolSlug}
      LIMIT 1
    `;

    const registration = pending[0];
    if (!registration) {
      throw new BadRequestException('Unable to create registration session');
    }

    const emailSent = await this.mailService.sendEmailVerification(adminEmail, otp);
    if (!emailSent) {
      // Keep any previous unfinished session intact if the replacement email fails.
      await this.prisma.$executeRaw`
        DELETE FROM "PendingSchoolRegistration"
        WHERE "id" = ${registration.id}
      `;
      throw new BadRequestException(
        'We could not send the verification email. Please check the mail configuration and try again.',
      );
    }

    // Replace only this administrator's older unfinished session after the new
    // OTP has been delivered successfully.
    await this.prisma.$executeRaw`
      DELETE FROM "PendingSchoolRegistration"
      WHERE "adminEmail" = ${adminEmail} AND "id" <> ${registration.id}
    `;

    return {
      message: 'School registration started. Verify your email to continue.',
      verificationRequired: true,
      verificationUserId: registration.id,
      schoolSlug: registration.schoolSlug,
      email: registration.adminEmail,
    };
  }

  async resend(id: string) {
    const pending = await this.findPending(id);
    if (!pending) {
      throw new BadRequestException(
        'Registration session not found. Please register again.',
      );
    }
    if (pending.verifiedAt) {
      throw new BadRequestException(
        'Email is already verified. Please continue with your registration.',
      );
    }

    // Cooldown is measured from the last OTP email, not from failed attempts.
    const lastSentAt = new Date(pending.otpLastSentAt || pending.updatedAt || 0);
    const cooldownMs = 30 * 1000;
    if (Date.now() - lastSentAt.getTime() < cooldownMs) {
      throw new BadRequestException('Please wait before requesting another OTP.');
    }

    const otp = String(randomInt(100000, 1000000));
    const now = new Date();
    const otpExpiresAt = new Date(now.getTime() + OTP_TTL_MS);

    // Deliver first, then replace the stored OTP. A mail-provider failure
    // must not invalidate the user's previously delivered verification code.
    const emailSent = await this.mailService.sendEmailVerification(
      pending.adminEmail,
      otp,
    );
    if (!emailSent) {
      throw new BadRequestException(
        'We could not resend the verification email. Please try again.',
      );
    }

    await this.prisma.$executeRaw`
      UPDATE "PendingSchoolRegistration"
      SET "otp" = ${await bcrypt.hash(otp, 10)},
          "otpExpiresAt" = ${otpExpiresAt},
          "otpAttempts" = 0,
          "otpLastSentAt" = ${now},
          "verifiedAt" = NULL,
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${id} AND "verifiedAt" IS NULL
    `;

    return {
      message: 'A new verification code has been sent.',
      verificationRequired: true,
      verificationUserId: id,
      schoolSlug: pending.schoolSlug,
      email: pending.adminEmail,
    };
  }

  async verify(id: string, otp: string) {
    const pending = await this.findPending(id);
    if (!pending) return null;

    if (pending.verifiedAt) {
      throw new BadRequestException(
        'Email already verified. Please continue with your registration.',
      );
    }

    const submittedOtp = this.normalizeOtp(otp);

    if (!/^\d{6}$/.test(submittedOtp)) {
      throw new BadRequestException('OTP must be a 6-digit code.');
    }

    if (pending.otpExpiresAt.getTime() <= Date.now()) {
      throw new BadRequestException(
        'OTP has expired. Please resend a new verification code.',
      );
    }

    // Increment attempts in a single conditional UPDATE. This makes the
    // five-attempt ceiling safe under concurrent requests: only one request
    // can claim each remaining attempt, and the sixth receives no returned row.
    const attemptRows = await this.prisma.$queryRaw<Array<{ otpAttempts: number }>>`
      UPDATE "PendingSchoolRegistration"
      SET "otpAttempts" = "otpAttempts" + 1,
          "updatedAt" = CURRENT_TIMESTAMP
      WHERE "id" = ${id}
        AND "verifiedAt" IS NULL
        AND "otpAttempts" < 5
      RETURNING "otpAttempts"
    `;
    if (!attemptRows.length) {
      throw new BadRequestException(
        'Too many incorrect OTP attempts. Please resend a new code.',
      );
    }

    if (!(await bcrypt.compare(submittedOtp, pending.otp))) {
      throw new BadRequestException(
        'Invalid OTP. Please enter the latest 6-digit code sent to your email.',
      );
    }

    const plan = await this.prisma.platformPlan.findUnique({
      where: { planKey: pending.requestedPlan },
    });
    if (!plan || !plan.isActive) {
      throw new BadRequestException('Selected subscription plan is unavailable');
    }

    const result = await this.prisma.$transaction(async (tx) => {
      const existingUser = await tx.user.findUnique({
        where: { email: pending.adminEmail },
        select: { id: true },
      });
      if (existingUser) {
        throw new ConflictException('Email already registered');
      }

      const existingSchool = await tx.school.findUnique({
        where: { slug: pending.schoolSlug },
        select: { id: true },
      });
      if (existingSchool) {
        throw new ConflictException('A school with this slug already exists');
      }

      let schoolCode = pending.schoolCode?.trim().toUpperCase() || generateSchoolCode(pending.schoolName);
      const codeTaken = await tx.school.findUnique({ where: { code: schoolCode }, select: { id: true } });
      if (codeTaken) {
        const baseCode = schoolCode;
        let suffix = 2;
        while (await tx.school.findUnique({ where: { code: `${baseCode}${suffix}` }, select: { id: true } })) suffix += 1;
        schoolCode = `${baseCode}${suffix}`;
      }

      const school = await tx.school.create({
        data: {
          name: pending.schoolName,
          slug: pending.schoolSlug,
          code: schoolCode,
          type: pending.schoolType,
          logoUrl: pending.logoUrl,
          phone: pending.schoolPhone,
          address: pending.schoolAddress,
          country: pending.country,
          city: pending.city,
          isActive: true,
        },
      });

      const user = await tx.user.create({
        data: {
          name: pending.adminName,
          email: pending.adminEmail,
          passwordHash: pending.passwordHash,
          role: 'SCHOOL_ADMIN',
          schoolId: school.id,
          phone: pending.adminPhone,
          loginId: `admin01@admin.${schoolCode.toLowerCase()}.edu.pk`,
          emailVerified: true,
        },
      });

      await tx.subscription.create({
        data: {
          schoolId: school.id,
          plan: plan.planKey,
          status: 'PENDING',
          endDate: this.endDate(new Date(), plan.period),
          amount: plan.price,
          currency: plan.currency,
        },
      });

      await tx.schoolRequest.create({
        data: {
          schoolName: school.name,
          ownerName: user.name,
          email: user.email,
          phone: pending.adminPhone,
          whatsapp: pending.adminPhone,
          city: pending.city,
          address: pending.schoolAddress,
          subdomain: pending.schoolSlug,
          requestedPlan: plan.planKey,
          status: 'PENDING',
        },
      });

      await tx.$executeRaw`
        UPDATE "PendingSchoolRegistration"
        SET "verifiedAt" = CURRENT_TIMESTAMP,
            "updatedAt" = CURRENT_TIMESTAMP
        WHERE "id" = ${id}
      `;

      return { school, user };
    });

    await this.prisma.$executeRaw`
      DELETE FROM "PendingSchoolRegistration"
      WHERE "id" = ${id}
    `;

    // Notify every active platform Super Admin after OTP verification creates the school request.
    try {
      const recipients = await this.prisma.user.findMany({
        where: { role: 'SUPER_ADMIN', isActive: true, deletedAt: null },
        select: { email: true },
      });
      const dashboardUrl = (this.configService.get<string>('FRONTEND_URL') || 'https://schoolos.click').replace(/\\/$/, '') + '/admin';
      await Promise.allSettled(recipients.filter((admin) => admin.email).map((admin) =>
        this.mailService.sendPlatformAdminAlert(
          admin.email,
          'SchoolOS — New school registration',
          result.school.name,
          `A new school registration was verified. Plan: ${plan.name}. School URL requested: ${result.school.slug}. Payment/approval may still be pending.`,
          dashboardUrl,
        ),
      ));
    } catch {
      // Registration must not fail because an alert email could not be delivered.
    }

    const accessToken = await this.jwtService.signAsync({
      sub: result.user.id,
      email: result.user.email,
      role: result.user.role,
      schoolId: result.school.id,
    });
    const refreshToken = uuidv4();
    await this.prisma.refreshToken.create({
      data: {
        token: refreshToken,
        userId: result.user.id,
        expiresAt: new Date(
          Date.now() +
            parseDurationMs(this.configService.get('JWT_REFRESH_EXPIRATION'), '7d'),
        ),
      },
    });

    return {
      message: 'Email verified successfully',
      user: {
        id: result.user.id,
        name: result.user.name,
        email: result.user.email,
        loginId: result.user.loginId,
        role: result.user.role,
        schoolId: result.school.id,
        schoolName: result.school.name,
        schoolSlug: result.school.slug,
        activationStatus: 'PAYMENT_PENDING',
        plan: plan.planKey,
      },
      accessToken,
      refreshToken,
    };
  }
}
