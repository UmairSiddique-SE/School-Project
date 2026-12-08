import * as nodemailer from 'nodemailer';
import { ConfigService } from '@nestjs/config';
import { MailService } from './mail.service';

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(),
}));

describe('MailService SMTP delivery diagnostics', () => {
  const transport = {
    sendMail: jest.fn(),
    verify: jest.fn(),
  };
  const settings: Record<string, string> = {
    SMTP_HOST: 'smtp-relay.brevo.com',
    SMTP_PORT: '587',
    SMTP_SECURE: 'false',
    SMTP_USER: 'brevo-smtp-login',
    SMTP_PASS: 'brevo-smtp-secret',
    SMTP_FROM: 'SchoolOS Support <support@schoolos.click>',
  };
  let service: MailService;

  beforeEach(() => {
    jest.clearAllMocks();
    (nodemailer.createTransport as jest.Mock).mockReturnValue(transport);
    transport.sendMail.mockResolvedValue({ messageId: 'accepted-message' });
    transport.verify.mockResolvedValue(true);
    const config = {
      get: jest.fn((key: string) => settings[key]),
    };
    service = new MailService(config as unknown as ConfigService);
  });

  it('configures the Brevo SMTP transport using host credentials without exposing them in status', async () => {
    expect(nodemailer.createTransport).toHaveBeenCalledWith({
      host: 'smtp-relay.brevo.com',
      port: 587,
      secure: false,
      auth: { user: 'brevo-smtp-login', pass: 'brevo-smtp-secret' },
    });

    const status = await service.getConnectionStatus();
    expect(status).toMatchObject({
      provider: 'SMTP',
      configured: true,
      senderConfigured: true,
      connected: true,
      sender: 'SchoolOS Support <support@schoolos.click>',
      host: 'smtp-relay.brevo.com',
      port: 587,
    });
    expect(JSON.stringify(status)).not.toContain('brevo-smtp-secret');
  });

  it('sends a login OTP through the configured sender', async () => {
    await expect(service.sendLoginOtp('student@example.com', '123456')).resolves.toBe(true);

    expect(transport.sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from: 'SchoolOS Support <support@schoolos.click>',
      to: 'student@example.com',
      subject: 'SchoolOS — New device sign-in verification',
      text: expect.stringContaining('123456'),
    }));
  });

  it('uses SMTP_FROM_NAME when the configured sender is a plain email address', async () => {
    const config = {
      get: jest.fn((key: string) => ({
        ...settings,
        SMTP_FROM: 'support@schoolos.click',
        SMTP_FROM_NAME: 'SchoolOS Support',
      } as Record<string, string>)[key]),
    };
    const namedSenderService = new MailService(config as unknown as ConfigService);

    await expect(namedSenderService.sendLoginOtp('student@example.com', '123456')).resolves.toBe(true);

    expect(transport.sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from: 'SchoolOS Support <support@schoolos.click>',
      to: 'student@example.com',
    }));
    await expect(namedSenderService.getConnectionStatus()).resolves.toMatchObject({
      sender: 'SchoolOS Support <support@schoolos.click>',
    });
  });

  it('lets SMTP_FROM_NAME override a display name already embedded in SMTP_FROM', async () => {
    const config = {
      get: jest.fn((key: string) => ({
        ...settings,
        SMTP_FROM: 'Old Sender <support@schoolos.click>',
        SMTP_FROM_NAME: 'SchoolOS',
      } as Record<string, string>)[key]),
    };
    const namedSenderService = new MailService(config as unknown as ConfigService);

    await namedSenderService.sendLoginOtp('student@example.com', '123456');

    expect(transport.sendMail).toHaveBeenCalledWith(expect.objectContaining({
      from: 'SchoolOS <support@schoolos.click>',
    }));
  });

  it('returns a failed result when the SMTP provider rejects a login OTP', async () => {
    transport.sendMail.mockRejectedValue(new Error('SMTP authentication failed'));

    await expect(service.sendLoginOtp('student@example.com', '123456')).resolves.toBe(false);
  });

  it('reports missing SMTP credentials without attempting a connection', async () => {
    const config = {
      get: jest.fn((key: string) => ({
        SMTP_HOST: 'smtp-relay.brevo.com',
        SMTP_PORT: '587',
        SMTP_SECURE: 'false',
      } as Record<string, string>)[key]),
    };
    const missingCredentialsService = new MailService(config as unknown as ConfigService);

    await expect(missingCredentialsService.getConnectionStatus()).resolves.toMatchObject({
      configured: false,
      connected: false,
      senderConfigured: false,
      sender: null,
    });
    expect(transport.verify).not.toHaveBeenCalled();
    await expect(missingCredentialsService.sendLoginOtp('student@example.com', '123456')).resolves.toBe(false);
  });

  it('returns false when SMTP verification fails', async () => {
    transport.verify.mockRejectedValue(new Error('Connection refused'));

    await expect(service.getConnectionStatus()).resolves.toMatchObject({
      configured: true,
      connected: false,
    });
  });
});
