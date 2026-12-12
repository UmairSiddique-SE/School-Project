import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../database/prisma.service';
import { MailService } from '../mail/mail.service';
import * as bcrypt from 'bcryptjs';
import { PendingSchoolRegistrationService } from './pending-school-registration.service';

describe('PendingSchoolRegistrationService', () => {
  const prisma = {
    platformPlan: { findUnique: jest.fn() },
    school: { findUnique: jest.fn() },
    pendingSchoolRegistration: { findUnique: jest.fn(), findFirst: jest.fn() },
    user: { findUnique: jest.fn() },
    $executeRaw: jest.fn(),
    $queryRaw: jest.fn(),
  };
  const mailService = { sendEmailVerification: jest.fn() };
  let service: PendingSchoolRegistrationService;

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.platformPlan.findUnique.mockResolvedValue({ isActive: true });
    prisma.school.findUnique.mockResolvedValue(null);
    prisma.pendingSchoolRegistration.findUnique.mockResolvedValue(null);
    prisma.pendingSchoolRegistration.findFirst.mockResolvedValue(null);
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.$executeRaw.mockResolvedValue(1);
    prisma.$queryRaw.mockImplementation(async (_query: TemplateStringsArray, schoolSlug?: string) => [{
      id: 'registration-1',
      schoolSlug: schoolSlug || 'green-valley',
      adminEmail: 'owner@example.com',
    }]);
    mailService.sendEmailVerification.mockResolvedValue(true);

    service = new PendingSchoolRegistrationService(
      prisma as unknown as PrismaService,
      mailService as unknown as MailService,
      {} as JwtService,
      {} as ConfigService,
    );
  });

  it.each(['FREE_TRIAL', 'PROFESSIONAL', 'PREMIUM'])('accepts selected public plan %s', async (planKey) => {
    await service.register({
      schoolName: 'Green Valley School',
      schoolSlug: 'green-valley',
      schoolType: 'SCHOOL',
      logoUrl: 'data:image/jpeg;base64,abc',
      schoolAddress: 'Main Road',
      schoolPhone: '03001234567',
      country: 'Pakistan',
      city: 'Lahore',
      adminName: 'School Owner',
      adminEmail: 'owner@example.com',
      adminPhone: '03001234567',
      adminPassword: 'a-secure-password',
      requestedPlan: planKey,
    } as any);

    expect(prisma.platformPlan.findUnique).toHaveBeenCalledWith({
      where: { planKey },
    });
  });

  it('rejects a requested portal slug that is already used by a school', async () => {
    prisma.school.findUnique.mockResolvedValue({ id: 'existing-school' });

    await expect(service.register({
      schoolName: 'Green Valley School',
      schoolSlug: 'green-valley',
      schoolType: 'SCHOOL',
      logoUrl: 'data:image/jpeg;base64,abc',
      schoolAddress: 'Main Road',
      schoolPhone: '03001234567',
      country: 'Pakistan',
      city: 'Lahore',
      adminName: 'School Owner',
      adminEmail: 'owner@example.com',
      adminPhone: '03001234567',
      adminPassword: 'a-secure-password',
      requestedPlan: 'PROFESSIONAL',
    })).rejects.toThrow('This school URL is already in use');

    expect(prisma.pendingSchoolRegistration.findUnique).toHaveBeenCalledWith({
      where: { schoolSlug: 'green-valley' },
      select: { id: true, adminEmail: true },
    });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('rejects a requested portal slug that is already reserved by another pending registration', async () => {
    prisma.pendingSchoolRegistration.findUnique.mockResolvedValue({ id: 'pending-school' });

    await expect(service.register({
      schoolName: 'Green Valley School',
      schoolSlug: 'green-valley',
      schoolType: 'SCHOOL',
      logoUrl: 'data:image/jpeg;base64,abc',
      schoolAddress: 'Main Road',
      schoolPhone: '03001234567',
      country: 'Pakistan',
      city: 'Lahore',
      adminName: 'School Owner',
      adminEmail: 'owner@example.com',
      adminPhone: '03001234567',
      adminPassword: 'a-secure-password',
      requestedPlan: 'PROFESSIONAL',
    })).rejects.toThrow('This school URL is already in use');

    expect(prisma.school.findUnique).toHaveBeenCalledWith({
      where: { slug: 'green-valley' },
      select: { id: true },
    });
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('replaces an older pending session for the same email when registration is retried', async () => {
    const result = await service.register({
      schoolName: 'Green Valley School',
      schoolSlug: 'green-valley',
      schoolType: 'SCHOOL',
      logoUrl: 'data:image/jpeg;base64,abc',
      schoolAddress: 'Main Road',
      schoolPhone: '03001234567',
      country: 'Pakistan',
      city: 'Lahore',
      adminName: 'School Owner',
      adminEmail: 'OWNER@example.com',
      adminPhone: '03001234567',
      adminPassword: 'a-secure-password',
      requestedPlan: 'PROFESSIONAL',
    });

    const deleteStatement = prisma.$executeRaw.mock.calls
      .map(([query]: [TemplateStringsArray]) => query.join(''))
      .find((query: string) => query.includes('DELETE FROM') && query.includes('"adminEmail"'));
    expect(deleteStatement).toBeDefined();
    expect(deleteStatement).not.toContain('"schoolSlug"');
    expect(result).toMatchObject({
      verificationRequired: true,
      verificationUserId: 'registration-1',
      email: 'owner@example.com',
    });
    expect(mailService.sendEmailVerification).toHaveBeenCalledWith(
      'owner@example.com',
      expect.stringMatching(/^\d{6}$/),
    );
  });


  it('resends verification for an existing pending registration with the same email and school slug', async () => {
    prisma.pendingSchoolRegistration.findUnique.mockResolvedValue({
      id: 'registration-1',
      adminEmail: 'owner@example.com',
    });
    prisma.$queryRaw.mockResolvedValueOnce([{
      id: 'registration-1',
      schoolSlug: 'green-valley',
      adminEmail: 'owner@example.com',
      otpLastSentAt: new Date(Date.now() - 60_000),
      updatedAt: new Date(Date.now() - 60_000),
      verifiedAt: null,
    }]);

    const result = await service.register({
      schoolName: 'Green Valley School',
      schoolSlug: 'green-valley',
      schoolType: 'SCHOOL',
      logoUrl: 'data:image/jpeg;base64,abc',
      schoolAddress: 'Main Road',
      schoolPhone: '03001234567',
      country: 'Pakistan',
      city: 'Lahore',
      adminName: 'School Owner',
      adminEmail: 'OWNER@example.com',
      adminPhone: '03001234567',
      adminPassword: 'a-secure-password',
      requestedPlan: 'PROFESSIONAL',
    });

    expect(mailService.sendEmailVerification).toHaveBeenCalledWith(
      'owner@example.com',
      expect.stringMatching(/^\d{6}$/),
    );
    expect(result).toMatchObject({
      verificationRequired: true,
      verificationUserId: 'registration-1',
      schoolSlug: 'green-valley',
      email: 'owner@example.com',
    });
    expect(prisma.$executeRaw).toHaveBeenCalledTimes(1);
  });

  it('returns a conflict when the email belongs to another unfinished registration', async () => {
    prisma.pendingSchoolRegistration.findFirst.mockResolvedValue({
      id: 'pending-other-school',
      schoolSlug: 'other-school',
    });

    await expect(service.register({
      schoolName: 'Green Valley School',
      schoolSlug: 'green-valley',
      schoolType: 'SCHOOL',
      logoUrl: 'data:image/jpeg;base64,abc',
      schoolAddress: 'Main Road',
      schoolPhone: '03001234567',
      country: 'Pakistan',
      city: 'Lahore',
      adminName: 'School Owner',
      adminEmail: 'owner@example.com',
      adminPhone: '03001234567',
      adminPassword: 'a-secure-password',
      requestedPlan: 'PROFESSIONAL',
    })).rejects.toThrow('An unfinished registration already uses this email');

    expect(prisma.$executeRaw).not.toHaveBeenCalled();
    expect(mailService.sendEmailVerification).not.toHaveBeenCalled();
  });

  it('preserves the previously delivered OTP when a resend email fails', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{
      id: 'registration-1',
      adminEmail: 'owner@example.com',
      otp: 'previous-hash',
      otpExpiresAt: new Date(Date.now() + 60_000),
      otpLastSentAt: new Date(Date.now() - 60_000),
      verifiedAt: null,
      otpAttempts: 2,
      updatedAt: new Date(),
    }]);
    mailService.sendEmailVerification.mockResolvedValue(false);

    await expect(service.resend('registration-1')).rejects.toThrow(
      'We could not resend the verification email',
    );

    expect(mailService.sendEmailVerification).toHaveBeenCalledWith(
      'owner@example.com',
      expect.stringMatching(/^\d{6}$/),
    );
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('stores the replacement OTP only after the email provider accepts the message', async () => {
    prisma.$queryRaw.mockResolvedValueOnce([{
      id: 'registration-1',
      adminEmail: 'owner@example.com',
      otp: 'previous-hash',
      otpExpiresAt: new Date(Date.now() + 60_000),
      otpLastSentAt: new Date(Date.now() - 60_000),
      verifiedAt: null,
      otpAttempts: 2,
      updatedAt: new Date(),
    }]);

    await service.resend('registration-1');

    expect(mailService.sendEmailVerification.mock.invocationCallOrder[0])
      .toBeLessThan(prisma.$executeRaw.mock.invocationCallOrder[0]);
    const updateStatement = prisma.$executeRaw.mock.calls
      .map(([query]: [TemplateStringsArray]) => query.join(''))
      .find((query: string) => query.includes('UPDATE "PendingSchoolRegistration"'));
    expect(updateStatement).toContain('"verifiedAt" IS NULL');
  });

  it('keeps the previous pending registration when the replacement OTP email cannot be sent', async () => {
    mailService.sendEmailVerification.mockResolvedValue(false);

    await expect(service.register({
      schoolName: 'Green Valley School',
      schoolSlug: 'green-valley',
      schoolType: 'SCHOOL',
      logoUrl: 'data:image/jpeg;base64,abc',
      schoolAddress: 'Main Road',
      schoolPhone: '03001234567',
      country: 'Pakistan',
      city: 'Lahore',
      adminName: 'School Owner',
      adminEmail: 'OWNER@example.com',
      adminPhone: '03001234567',
      adminPassword: 'a-secure-password',
      requestedPlan: 'PROFESSIONAL',
    })).rejects.toThrow('We could not send the verification email');

    const cleanupStatement = prisma.$executeRaw.mock.calls
      .map(([query]: [TemplateStringsArray]) => query.join(''))
      .find((query: string) => query.includes('DELETE FROM') && query.includes('WHERE "id"'));
    expect(cleanupStatement).toBeDefined();
    expect(cleanupStatement).not.toContain('"adminEmail"');
  });

  it('rejects platform-reserved subdomains before creating a pending registration', async () => {
    await expect(service.register({
      schoolName: 'API School',
      schoolSlug: 'api',
      schoolType: 'SCHOOL',
      logoUrl: 'data:image/jpeg;base64,abc',
      schoolAddress: 'Main Road',
      schoolPhone: '03001234567',
      country: 'Pakistan',
      city: 'Lahore',
      adminName: 'School Owner',
      adminEmail: 'owner@example.com',
      adminPhone: '03001234567',
      adminPassword: 'a-secure-password',
      requestedPlan: 'PROFESSIONAL',
    } as any)).rejects.toThrow('reserved by SchoolOS');

    expect(prisma.platformPlan.findUnique).not.toHaveBeenCalled();
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('rejects an email address accidentally submitted in schoolAddress', async () => {
    await expect(service.register({
      schoolName: 'Green Valley School',
      schoolSlug: 'green-valley',
      schoolType: 'SCHOOL',
      logoUrl: 'data:image/jpeg;base64,abc',
      schoolAddress: 'owner@gmail.com',
      schoolPhone: '03001234567',
      country: 'Pakistan',
      city: 'Lahore',
      adminName: 'School Owner',
      adminEmail: 'owner@gmail.com',
      adminPhone: '03001234567',
      adminPassword: 'a-secure-password',
      requestedPlan: 'PROFESSIONAL',
    })).rejects.toThrow('School address cannot be an email address');

    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('updates an existing unverified pending session when editing email or address with verificationUserId', async () => {
    prisma.pendingSchoolRegistration.findUnique.mockResolvedValue({ id: 'registration-1' });
    prisma.$queryRaw.mockResolvedValueOnce([{
      id: 'registration-1',
      schoolSlug: 'green-valley',
      adminEmail: 'old@gmail.com',
      verifiedAt: null,
    }]);

    const result = await service.register({
      schoolName: 'Green Valley School',
      schoolSlug: 'green-valley',
      schoolType: 'SCHOOL',
      logoUrl: 'data:image/jpeg;base64,abc',
      schoolAddress: '12 Main Road, Lahore',
      schoolPhone: '03001234567',
      country: 'Pakistan',
      city: 'Lahore',
      adminName: 'School Owner',
      adminEmail: 'updated@gmail.com',
      adminPhone: '03001234567',
      adminPassword: 'a-secure-password',
      requestedPlan: 'PROFESSIONAL',
      verificationUserId: 'registration-1',
    });

    expect(mailService.sendEmailVerification).toHaveBeenCalledWith(
      'updated@gmail.com',
      expect.stringMatching(/^\d{6}$/),
    );
    const updateStatement = prisma.$executeRaw.mock.calls
      .map(([query]: [TemplateStringsArray]) => query.join(''))
      .find((query: string) => query.includes('UPDATE "PendingSchoolRegistration"'));
    expect(updateStatement).toBeDefined();
    expect(result).toMatchObject({
      verificationRequired: true,
      verificationUserId: 'registration-1',
      schoolSlug: 'green-valley',
      email: 'updated@gmail.com',
    });
  });

  it('preserves the existing pending session when editing email fails to send verification OTP', async () => {
    prisma.pendingSchoolRegistration.findUnique.mockResolvedValue({ id: 'registration-1' });
    prisma.$queryRaw.mockResolvedValueOnce([{
      id: 'registration-1',
      schoolSlug: 'green-valley',
      adminEmail: 'old@gmail.com',
      verifiedAt: null,
    }]);
    mailService.sendEmailVerification.mockResolvedValue(false);

    await expect(service.register({
      schoolName: 'Green Valley School',
      schoolSlug: 'green-valley',
      schoolType: 'SCHOOL',
      logoUrl: 'data:image/jpeg;base64,abc',
      schoolAddress: '12 Main Road, Lahore',
      schoolPhone: '03001234567',
      country: 'Pakistan',
      city: 'Lahore',
      adminName: 'School Owner',
      adminEmail: 'updated@gmail.com',
      adminPhone: '03001234567',
      adminPassword: 'a-secure-password',
      requestedPlan: 'PROFESSIONAL',
      verificationUserId: 'registration-1',
    })).rejects.toThrow('We could not send the verification email');

    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

  it('atomically blocks a sixth OTP verification attempt even when requests race', async () => {
    prisma.$queryRaw
      .mockResolvedValueOnce([{
        id: 'registration-1',
        schoolName: 'Green Valley School',
        schoolSlug: 'green-valley',
        schoolCode: 'GREEN',
        schoolType: 'SCHOOL',
        logoUrl: 'logo',
        schoolAddress: 'Main Road',
        schoolPhone: '03001234567',
        country: 'Pakistan',
        city: 'Lahore',
        adminName: 'School Owner',
        adminEmail: 'owner@example.com',
        adminPhone: '03001234567',
        passwordHash: 'password-hash',
        requestedPlan: 'PROFESSIONAL',
        otp: await bcrypt.hash('123456', 4),
        otpExpiresAt: new Date(Date.now() + 60_000),
        otpLastSentAt: new Date(),
        verifiedAt: null,
        otpAttempts: 5,
        updatedAt: new Date(),
      }])
      .mockResolvedValueOnce([]);

    await expect(service.verify('registration-1', '123456')).rejects.toThrow(
      'Too many incorrect OTP attempts. Please resend a new code.',
    );

    const attemptStatement = prisma.$queryRaw.mock.calls
      .map(([query]: [TemplateStringsArray]) => query.join(''))
      .find((query: string) => query.includes('UPDATE "PendingSchoolRegistration"') && query.includes('otpAttempts'));
    expect(attemptStatement).toContain('"otpAttempts" = "otpAttempts" + 1');
    expect(attemptStatement).toContain('"otpAttempts" < 5');
    expect(prisma.$queryRaw).toHaveBeenCalledTimes(2);
    expect(prisma.$executeRaw).not.toHaveBeenCalled();
  });

});
