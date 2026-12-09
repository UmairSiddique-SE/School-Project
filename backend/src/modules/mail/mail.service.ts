import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: nodemailer.Transporter;
  private readonly smtpConfigured: boolean;
  private readonly senderConfigured: boolean;
  private readonly smtpHost: string;
  private readonly smtpPort: number;

  constructor(private readonly configService: ConfigService) {
    const smtpUser = this.configService.get<string>('SMTP_USER') || undefined;
    const smtpPass = this.configService.get<string>('SMTP_PASS') || undefined;
    this.smtpHost = this.configService.get<string>('SMTP_HOST') || 'smtp-relay.brevo.com';
    this.smtpPort = Number(this.configService.get<string>('SMTP_PORT') || '587');
    const smtpSecure = (this.configService.get<string>('SMTP_SECURE') || 'false').toLowerCase() === 'true';
    this.smtpConfigured = Boolean(smtpUser && smtpPass);
    this.senderConfigured = Boolean(
      this.configService.get<string>('SMTP_FROM') ||
      this.configService.get<string>('SMTP_FROM_EMAIL'),
    );

    this.logger.log(
      `SMTP configured: host=${this.smtpHost}, port=${this.smtpPort}, secure=${smtpSecure}, user_set=${!!smtpUser}, pass_set=${!!smtpPass}, sender_set=${this.senderConfigured}`,
    );

    this.transporter = nodemailer.createTransport({
      host: this.smtpHost,
      port: this.smtpPort,
      secure: smtpSecure,
      ...(smtpUser && smtpPass ? { auth: { user: smtpUser, pass: smtpPass } } : {}),
    });
  }

  private escapeHtml(value: string): string {
    return value.replace(/[&<>"']/g, (char) => (
      { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char] || char
    ));
  }

  private getSender(): string {
    const configuredSender =
      this.configService.get<string>('SMTP_FROM') ||
      this.configService.get<string>('SMTP_FROM_EMAIL') ||
      this.configService.get<string>('SMTP_USER') ||
      'noreply@schoolos.click';
    const senderName = (this.configService.get<string>('SMTP_FROM_NAME') || '')
      .replace(/[\r\n"<>]/g, '')
      .trim();

    // Preserve an already formatted sender when SMTP_FROM_NAME is absent.
    // If a display name is configured separately, normalize either a bare
    // address or "Old Name <address>" into the requested SchoolOS identity.
    if (!senderName) return configuredSender;
    const addressMatch = configuredSender.match(/<\s*([^<>]+?)\s*>/);
    const address = (addressMatch?.[1] || configuredSender).trim();
    return `${senderName} <${address}>`;
  }

  async sendMail(to: string, subject: string, html: string, text?: string): Promise<void> {
    if (!this.smtpConfigured) {
      throw new Error('SMTP credentials are not configured. Set SMTP_USER and SMTP_PASS on the backend host.');
    }
    await this.transporter.sendMail({ from: this.getSender(), to, subject, html, text });
    this.logger.log('Email accepted by SMTP transport');
  }

  async getConnectionStatus() {
    const connected = this.smtpConfigured ? await this.verifyConnection() : false;
    return {
      provider: 'SMTP',
      configured: this.smtpConfigured,
      senderConfigured: this.senderConfigured,
      connected,
      sender: this.senderConfigured ? this.getSender() : null,
      host: this.smtpHost,
      port: this.smtpPort,
      checkedAt: new Date().toISOString(),
    };
  }

  async sendTemplateTest(to: string, subject: string, body: string): Promise<void> {
    const sampleValues: Record<string, string> = {
      schoolName: 'Demo School',
      slug: 'demo-school',
      adminEmail: to,
      tempPassword: '[hidden for test]',
      plan: 'Professional',
      expiryDate: '31 December 2026',
      days: '7',
      amount: 'PKR 3,000',
      receiptNo: 'TEST-0001',
      reason: 'sample test reason',
      name: 'SchoolOS Admin',
      resetLink: 'https://schoolos.click/reset-password?token=sample',
    };
    const render = (value: string) => value.replace(/\{([a-zA-Z0-9_]+)\}/g, (_match, key: string) => sampleValues[key] ?? `[${key}]`);
    const renderedSubject = render(subject);
    const renderedBody = render(body);
    const safeSubject = this.escapeHtml(renderedSubject);
    const safeBody = this.escapeHtml(renderedBody);

    await this.sendMail(
      to,
      `[TEST] ${renderedSubject}`,
      `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#0f172a"><p style="font-size:12px;color:#64748b">SchoolOS test message — not a real account notification</p><h2>${safeSubject}</h2><pre style="white-space:pre-wrap;font:14px/1.6 Arial,sans-serif">${safeBody}</pre></div>`,
      `SchoolOS test message — not a real account notification\n\n${renderedSubject}\n\n${renderedBody}`,
    );
  }

  async sendEmailVerification(to: string, otp: string): Promise<boolean> {
    try {
      await this.sendMail(
        to,
        'SchoolOS — Verify Your Email',
        `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto"><h2>SchoolOS</h2><p>Your verification code is:</p><h1>${this.escapeHtml(otp)}</h1><p>This code expires in 30 minutes.</p></div>`,
        `Your SchoolOS verification code is ${otp}. It expires in 30 minutes.`,
      );
      return true;
    } catch (error: unknown) {
      this.logger.error(error instanceof Error ? error.message : 'Verification email failed');
      return false;
    }
  }

  async sendLoginOtp(to: string, otp: string): Promise<boolean> {
    try {
      await this.sendMail(
        to,
        'SchoolOS — New device sign-in verification',
        `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#0f172a"><h2>SchoolOS security verification</h2><p>A sign-in attempt was made from a new browser or device.</p><p>Use this one-time code to continue:</p><h1 style="letter-spacing:8px;color:#0f766e">${this.escapeHtml(otp)}</h1><p>This code expires in 10 minutes. If you did not request it, you can ignore this email and change your password.</p></div>`,
        `Your SchoolOS new-device sign-in code is ${otp}. It expires in 10 minutes.`,
      );
      return true;
    } catch (error: unknown) {
      this.logger.error(error instanceof Error ? error.message : 'Login OTP email failed');
      return false;
    }
  }

  async sendVerificationEmail(to: string, name: string, verificationUrl: string): Promise<void> {
    const safeName = this.escapeHtml(name);
    const safeUrl = this.escapeHtml(verificationUrl);
    await this.sendMail(
      to,
      'Verify your SchoolOS email',
      `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto"><h2>Welcome to SchoolOS</h2><p>Hello ${safeName},</p><p><a href="${safeUrl}">Verify Email</a></p></div>`,
      `Hello ${name}, verify your SchoolOS email: ${verificationUrl}`,
    );
  }


  async sendPaymentSubmitted(to: string, adminName: string, schoolName: string, amount: number, planName: string): Promise<void> {
    const safeAdmin = this.escapeHtml(adminName || 'School Administrator');
    const safeSchool = this.escapeHtml(schoolName);
    const safePlan = this.escapeHtml(planName);
    const formattedAmount = new Intl.NumberFormat('en-PK').format(amount);
    await this.sendMail(
      to,
      'SchoolOS — Payment submitted successfully',
      `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto;color:#0f172a"><h2>Payment submitted successfully</h2><p>Hello ${safeAdmin},</p><p>Your payment details for <strong>${safeSchool}</strong> have been received by SchoolOS.</p><p><strong>Plan:</strong> ${safePlan}<br/><strong>Amount:</strong> PKR ${formattedAmount}</p><p><strong>Status:</strong> Waiting for Super Admin verification and school approval.</p><p>We will email you again when your school is approved.</p></div>`,
      `Hello ${adminName}, your SchoolOS payment details for ${schoolName} (PKR ${formattedAmount}, ${planName}) were submitted successfully. Status: Waiting for Super Admin verification and school approval.`,
    );
  }


  async sendNewSchoolRegistrationAlert(
    to: string,
    details: { schoolName: string; slug: string; adminName: string; adminEmail: string; plan: string; city: string },
  ): Promise<void> {
    const safe = (value: string) => this.escapeHtml(value || "Not provided");
    const schoolUrl = `https://${encodeURIComponent(details.slug)}.schoolos.click/`;
    await this.sendMail(
      to,
      `SchoolOS — New school registration: ${details.schoolName}`,
      `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#0f172a"><h2>New school registration received</h2><p>A school has verified its email and completed the initial registration.</p><p><strong>School:</strong> ${safe(details.schoolName)}<br/><strong>School URL:</strong> <a href="${schoolUrl}">${schoolUrl}</a><br/><strong>Admin:</strong> ${safe(details.adminName)}<br/><strong>Admin email:</strong> ${safe(details.adminEmail)}<br/><strong>Plan:</strong> ${safe(details.plan)}<br/><strong>City:</strong> ${safe(details.city)}</p><p>Status: Waiting for payment (if paid plan) and Super Admin review.</p><p>Please open the Super Admin dashboard to review this registration.</p></div>`,
      `New school registration: ${details.schoolName}\nURL: ${schoolUrl}\nAdmin: ${details.adminName} (${details.adminEmail})\nPlan: ${details.plan}\nCity: ${details.city}\nStatus: Pending review.`,
    );
  }

  async sendSchoolRegistrationReceived(
    to: string,
    adminName: string,
    schoolName: string,
    slug: string,
    plan: string,
    requiresPayment: boolean,
  ): Promise<void> {
    const safeName = this.escapeHtml(adminName || "School Administrator");
    const safeSchool = this.escapeHtml(schoolName);
    const safePlan = this.escapeHtml(plan);
    const schoolUrl = `https://${encodeURIComponent(slug)}.schoolos.click/`;
    const nextStep = requiresPayment
      ? "Your next step is to submit your plan payment and transaction reference or screenshot. Super Admin will review it after submission."
      : "Your free registration is now waiting for Super Admin approval. We will email you when its status changes.";
    await this.sendMail(
      to,
      `SchoolOS — ${schoolName} registration received`,
      `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#0f172a"><h2>Registration received</h2><p>Hello ${safeName},</p><p>We have received the verified registration for <strong>${safeSchool}</strong>.</p><p><strong>School website:</strong> <a href="${schoolUrl}">${schoolUrl}</a><br/><strong>Selected plan:</strong> ${safePlan}<br/><strong>Status:</strong> Waiting for next step / review.</p><p>${this.escapeHtml(nextStep)}</p><p>SchoolOS will email you when your registration or payment status changes.</p></div>`,
      `Hello ${adminName}, we received the verified registration for ${schoolName}. Plan: ${plan}. URL: ${schoolUrl}. ${nextStep}`,
    );
  }


  async sendSuperAdminPaymentSubmitted(
    to: string,
    details: { schoolName: string; slug: string; adminEmail: string; amount: number; plan: string; method: string; reference?: string | null },
  ): Promise<void> {
    const safe = (value: string) => this.escapeHtml(value || "Not provided");
    const schoolUrl = `https://${encodeURIComponent(details.slug)}.schoolos.click/`;
    const amount = new Intl.NumberFormat("en-PK").format(details.amount);
    await this.sendMail(
      to,
      `SchoolOS — Payment submitted for review: ${details.schoolName}`,
      `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#0f172a"><h2>New school payment submitted</h2><p><strong>School:</strong> ${safe(details.schoolName)}<br/><strong>School URL:</strong> <a href="${schoolUrl}">${schoolUrl}</a><br/><strong>Admin email:</strong> ${safe(details.adminEmail)}<br/><strong>Plan:</strong> ${safe(details.plan)}<br/><strong>Amount:</strong> PKR ${amount}<br/><strong>Method:</strong> ${safe(details.method)}<br/><strong>Reference:</strong> ${safe(details.reference || "Screenshot submitted / no reference")}</p><p>Status: Waiting for Super Admin payment review.</p></div>`,
      `Payment submitted for ${details.schoolName}. Admin: ${details.adminEmail}. Plan: ${details.plan}. Amount: PKR ${amount}. Method: ${details.method}. Reference: ${details.reference || "No reference"}.`,
    );
  }

  async sendPaymentReviewUpdate(
    to: string,
    schoolName: string,
    status: "APPROVED" | "REJECTED",
    notes?: string | null,
  ): Promise<void> {
    const safeSchool = this.escapeHtml(schoolName);
    const safeNotes = this.escapeHtml(notes?.trim() || "No additional notes were provided.");
    const approved = status === "APPROVED";
    const heading = approved ? "Payment verified" : "Payment needs attention";
    const message = approved
      ? "Your payment has been verified. Your school registration is still subject to final Super Admin approval."
      : "Your payment was not approved. Please review the note below and submit a corrected payment proof.";
    await this.sendMail(
      to,
      `SchoolOS — ${heading}: ${schoolName}`,
      `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#0f172a"><h2>${heading}</h2><p>School: <strong>${safeSchool}</strong></p><p>${message}</p><p><strong>Review note:</strong> ${safeNotes}</p></div>`,
      `${heading}: ${schoolName}. ${message} Review note: ${notes || "No additional notes were provided."}`,
    );
  }

  async sendSchoolRegistrationRejected(
    to: string,
    schoolName: string,
    notes?: string | null,
  ): Promise<void> {
    const safeSchool = this.escapeHtml(schoolName);
    const safeNotes = this.escapeHtml(notes?.trim() || "Please contact SchoolOS support for details.");
    await this.sendMail(
      to,
      `SchoolOS — Registration update: ${schoolName}`,
      `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#0f172a"><h2>Registration not approved</h2><p>Your registration for <strong>${safeSchool}</strong> was not approved at this time.</p><p><strong>Review note:</strong> ${safeNotes}</p><p>Please contact SchoolOS support if you need clarification.</p></div>`,
      `Your registration for ${schoolName} was not approved. Review note: ${notes || "Please contact SchoolOS support."}`,
    );
  }

  async sendSchoolApprovalEmail(to: string, schoolName: string, loginUrl: string): Promise<void> {
    const safeSchoolName = this.escapeHtml(schoolName);
    const safeLoginUrl = this.escapeHtml(loginUrl);
    await this.sendMail(
      to,
      'Your SchoolOS school has been approved',
      `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto"><h2>School Approved</h2><p>Your school <strong>${safeSchoolName}</strong> has been approved.</p><p><a href="${safeLoginUrl}">Open School Portal</a></p></div>`,
      `Your school ${schoolName} has been approved.\n\n${loginUrl}`,
    );
  }

  async sendPasswordReset(to: string, token: string): Promise<boolean> {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:5173';
    const resetUrl = `${frontendUrl}/reset-password?token=${encodeURIComponent(token)}`;
    try {
      await this.sendMail(
        to,
        'SchoolOS — Password Reset',
        `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto"><h2>Password Reset</h2><p><a href="${this.escapeHtml(resetUrl)}">Reset Password</a></p></div>`,
        `Reset your SchoolOS password: ${resetUrl}`,
      );
      return true;
    } catch (error: unknown) {
      this.logger.error(error instanceof Error ? error.message : 'Password reset email failed');
      return false;
    }
  }

  async sendPasswordResetEmail(to: string, name: string, resetUrl: string): Promise<void> {
    const safeName = this.escapeHtml(name);
    const safeUrl = this.escapeHtml(resetUrl);
    await this.sendMail(
      to,
      'Reset your SchoolOS password',
      `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto"><h2>Password Reset</h2><p>Hello ${safeName},</p><p><a href="${safeUrl}">Reset Password</a></p></div>`,
      `Hello ${name}, reset your SchoolOS password: ${resetUrl}`,
    );
  }

  async sendSchoolOnboarding(to: string, details: { schoolName: string; schoolSlug: string; adminName: string; temporaryPassword: string; plan: string }): Promise<boolean> {
    const frontendUrl = this.configService.get<string>('FRONTEND_URL') || 'http://localhost:5173';
    const loginUrl = `${frontendUrl}/${details.schoolSlug}/login`;
    const safeSchoolName = this.escapeHtml(details.schoolName);
    const safeAdminName = this.escapeHtml(details.adminName);
    const safeLoginUrl = this.escapeHtml(loginUrl);
    const safePassword = this.escapeHtml(details.temporaryPassword);
    const safePlan = this.escapeHtml(details.plan);
    try {
      await this.sendMail(
        to,
        `Your ${details.schoolName} SchoolOS account is ready`,
        `<div style="font-family:Arial,sans-serif;max-width:600px;margin:auto"><h2>School Approved</h2><p>Hello ${safeAdminName},</p><p>Your school <strong>${safeSchoolName}</strong> has been approved.</p><p><strong>Login:</strong> <a href="${safeLoginUrl}">${safeLoginUrl}</a></p><p><strong>Email:</strong> ${this.escapeHtml(to)}</p><p><strong>Temporary Password:</strong> ${safePassword}</p><p><strong>Plan:</strong> ${safePlan}</p><p>Please change the temporary password after signing in.</p></div>`,
        `Your school was approved.\n\nLogin: ${loginUrl}\nEmail: ${to}\nTemporary password: ${details.temporaryPassword}\nPlan: ${details.plan}`,
      );
      return true;
    } catch (error: unknown) {
      this.logger.error(error instanceof Error ? error.message : 'Onboarding email failed');
      return false;
    }
  }

  async verifyConnection(): Promise<boolean> {
    if (!this.smtpConfigured) {
      this.logger.warn('SMTP connection check skipped because SMTP_USER or SMTP_PASS is missing');
      return false;
    }
    try {
      await this.transporter.verify();
      this.logger.log('SMTP connection verified successfully');
      return true;
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Unknown SMTP error';
      this.logger.error(`SMTP connection failed: ${message}`);
      return false;
    }
  }
}
