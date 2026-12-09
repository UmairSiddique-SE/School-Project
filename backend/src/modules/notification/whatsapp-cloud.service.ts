import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { PrismaService } from '../database/prisma.service';

export type WhatsAppEventType =
  | 'ABSENCE_ALERT'
  | 'LATE_ARRIVAL'
  | 'FEE_REMINDER'
  | 'PAYMENT_CONFIRMATION'
  | 'HOMEWORK_NOTICE'
  | 'EXAM_RESULT'
  | 'SCHOOL_NOTICE';

@Injectable()
export class WhatsAppCloudService {
  private readonly logger = new Logger(WhatsAppCloudService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {}

  private encryptionKey(): Buffer {
    const secret = this.config.get<string>('WHATSAPP_TOKEN_ENCRYPTION_KEY') || '';
    if (secret.length < 32) {
      throw new InternalServerErrorException('Set WHATSAPP_TOKEN_ENCRYPTION_KEY to a random secret of at least 32 characters before enabling WhatsApp.');
    }
    return createHash('sha256').update(secret, 'utf8').digest();
  }

  private encryptToken(token: string): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.encryptionKey(), iv);
    const encrypted = Buffer.concat([cipher.update(token, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return ['v1', iv.toString('base64url'), tag.toString('base64url'), encrypted.toString('base64url')].join('.');
  }

  private decryptToken(payload: string): string {
    const [version, ivValue, tagValue, encryptedValue] = String(payload || '').split('.');
    if (version !== 'v1' || !ivValue || !tagValue || !encryptedValue) {
      throw new InternalServerErrorException('Stored WhatsApp token is not in a supported encrypted format.');
    }
    try {
      const decipher = createDecipheriv('aes-256-gcm', this.encryptionKey(), Buffer.from(ivValue, 'base64url'));
      decipher.setAuthTag(Buffer.from(tagValue, 'base64url'));
      return Buffer.concat([
        decipher.update(Buffer.from(encryptedValue, 'base64url')),
        decipher.final(),
      ]).toString('utf8');
    } catch {
      throw new InternalServerErrorException('Unable to decrypt the WhatsApp access token. Check WHATSAPP_TOKEN_ENCRYPTION_KEY.');
    }
  }

  async setSchoolConfig(
    schoolId: string,
    cfg: { phoneNumberId?: string; accessToken?: string; isEnabled: boolean },
  ) {
    if (typeof cfg.isEnabled !== 'boolean') throw new BadRequestException('WhatsApp enabled status must be a boolean.');
    const phoneNumberId = cfg.phoneNumberId?.trim();
    const accessToken = cfg.accessToken?.trim();
    if (accessToken && (accessToken.length < 20 || accessToken.length > 4096)) throw new BadRequestException('WhatsApp access token length is invalid.');
    if (phoneNumberId && !/^\d{5,30}$/.test(phoneNumberId)) {
      throw new BadRequestException('WhatsApp Phone Number ID must contain digits only.');
    }
    const existing = await this.prisma.whatsAppConfig.findUnique({ where: { schoolId } });
    const encryptedToken = accessToken ? this.encryptToken(accessToken) : undefined;
    const nextPhoneNumberId = phoneNumberId || existing?.phoneNumberId || null;
    const nextToken = encryptedToken || existing?.accessToken || null;
    if (cfg.isEnabled && (!nextPhoneNumberId || !nextToken)) {
      throw new BadRequestException('Add a Phone Number ID and encrypted access token before enabling WhatsApp.');
    }
    const saved = await this.prisma.whatsAppConfig.upsert({
      where: { schoolId },
      create: {
        schoolId,
        phoneNumberId: nextPhoneNumberId,
        accessToken: nextToken,
        isEnabled: Boolean(cfg.isEnabled),
      },
      update: {
        ...(phoneNumberId ? { phoneNumberId } : {}),
        ...(encryptedToken ? { accessToken: encryptedToken } : {}),
        isEnabled: Boolean(cfg.isEnabled),
      },
    });
    return {
      schoolId: saved.schoolId,
      isEnabled: saved.isEnabled,
      hasPhoneNumberId: Boolean(saved.phoneNumberId),
      hasAccessToken: Boolean(saved.accessToken),
      encryptionReady: (this.config.get<string>('WHATSAPP_TOKEN_ENCRYPTION_KEY') || '').length >= 32,
    };
  }

  async getSchoolConfig(schoolId: string) {
    const cfg = await this.prisma.whatsAppConfig.findUnique({ where: { schoolId } });
    const encryptionSecret = this.config.get<string>('WHATSAPP_TOKEN_ENCRYPTION_KEY') || '';
    return {
      schoolId,
      isEnabled: cfg?.isEnabled ?? false,
      hasPhoneNumberId: Boolean(cfg?.phoneNumberId),
      hasAccessToken: Boolean(cfg?.accessToken),
      encryptionReady: encryptionSecret.length >= 32,
    };
  }

  async getDeliveryLogs(schoolId: string) {
    return this.prisma.whatsAppDeliveryLog.findMany({
      where: { schoolId },
      orderBy: { createdAt: 'desc' },
      take: 100,
    });
  }

  async sendTemplateMessage(params: {
    schoolId: string;
    recipientPhone: string;
    eventType: WhatsAppEventType;
    templateName: string;
    variables: string[];
  }) {
    const rawPhone = String(params.recipientPhone || '').trim();
    if (!/^\+?[0-9\s()-]+$/.test(rawPhone)) throw new BadRequestException('Recipient phone must be an international number with country code.');
    const recipientPhone = rawPhone.replace(/\D/g, '');
    const templateName = String(params.templateName || '').trim();
    const allowedEvents = new Set(['ABSENCE_ALERT', 'LATE_ARRIVAL', 'FEE_REMINDER', 'PAYMENT_CONFIRMATION', 'HOMEWORK_NOTICE', 'EXAM_RESULT', 'SCHOOL_NOTICE']);
    if (!/^\d{10,15}$/.test(recipientPhone)) throw new BadRequestException('Recipient phone must contain 10 to 15 digits.');
    if (!allowedEvents.has(params.eventType)) throw new BadRequestException('Unsupported WhatsApp event type.');
    if (!/^[a-z0-9_]{2,512}$/.test(templateName)) throw new BadRequestException('Invalid WhatsApp template name.');
    const variables = params.variables === undefined ? [] : params.variables;
    if (!Array.isArray(variables) || variables.length > 20 || variables.some((value) => String(value).length > 1024)) {
      throw new BadRequestException('WhatsApp template variables are invalid.');
    }

    const cfg = await this.prisma.whatsAppConfig.findUnique({ where: { schoolId: params.schoolId } });
    if (!cfg?.isEnabled || !cfg.phoneNumberId || !cfg.accessToken) {
      return this.prisma.whatsAppDeliveryLog.create({
        data: {
          schoolId: params.schoolId,
          recipientPhone,
          eventType: params.eventType,
          templateName,
          status: 'NOT_CONFIGURED',
          errorMessage: 'WhatsApp Business Cloud API credentials are not configured for this school.',
          attempts: 0,
        },
      });
    }

    const graphVersion = this.config.get<string>('WHATSAPP_GRAPH_API_VERSION') || 'v23.0';
    const url = `https://graph.facebook.com/${graphVersion}/${cfg.phoneNumberId}/messages`;
    let status: 'SENT' | 'FAILED' = 'FAILED';
    let errorMessage: string | undefined;
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${this.decryptToken(cfg.accessToken)}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: recipientPhone,
          type: 'template',
          template: {
            name: templateName,
            language: { code: 'en' },
            ...(variables.length ? { components: [{
              type: 'body',
              parameters: variables.map((value) => ({ type: 'text', text: String(value) })),
            }] } : {}),
          },
        }),
      });
      const payload = await response.json() as { messages?: Array<{ id?: string }>; error?: { message?: string } };
      if (response.ok && payload.messages?.[0]?.id) {
        status = 'SENT';
      } else {
        errorMessage = payload.error?.message || `Meta Graph API returned HTTP ${response.status}.`;
      }
    } catch (error: unknown) {
      errorMessage = error instanceof Error ? error.message : 'Network error calling WhatsApp Cloud API.';
      this.logger.warn(`WhatsApp delivery failed for school ${params.schoolId}: ${errorMessage}`);
    }

    return this.prisma.whatsAppDeliveryLog.create({
      data: {
        schoolId: params.schoolId,
        recipientPhone,
        eventType: params.eventType,
        templateName,
        status,
        errorMessage,
        attempts: 1,
      },
    });
  }
}
