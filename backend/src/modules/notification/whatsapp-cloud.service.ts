import { Injectable, Logger } from '@nestjs/common';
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

  constructor(private readonly prisma: PrismaService) {}

  async setSchoolConfig(
    schoolId: string,
    cfg: { phoneNumberId?: string; accessToken?: string; isEnabled: boolean },
  ) {
    const saved = await this.prisma.whatsAppConfig.upsert({
      where: { schoolId },
      create: {
        schoolId,
        phoneNumberId: cfg.phoneNumberId,
        accessToken: cfg.accessToken,
        isEnabled: Boolean(cfg.isEnabled),
      },
      update: {
        ...(cfg.phoneNumberId !== undefined ? { phoneNumberId: cfg.phoneNumberId } : {}),
        ...(cfg.accessToken !== undefined ? { accessToken: cfg.accessToken } : {}),
        isEnabled: Boolean(cfg.isEnabled),
      },
    });
    return {
      schoolId: saved.schoolId,
      isEnabled: saved.isEnabled,
      hasPhoneNumberId: Boolean(saved.phoneNumberId),
      hasAccessToken: Boolean(saved.accessToken),
    };
  }

  async getSchoolConfig(schoolId: string) {
    const cfg = await this.prisma.whatsAppConfig.findUnique({ where: { schoolId } });
    return {
      schoolId,
      isEnabled: cfg?.isEnabled ?? false,
      hasPhoneNumberId: Boolean(cfg?.phoneNumberId),
      hasAccessToken: Boolean(cfg?.accessToken),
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
    const cfg = await this.prisma.whatsAppConfig.findUnique({ where: { schoolId: params.schoolId } });

    if (!cfg?.isEnabled || !cfg.phoneNumberId || !cfg.accessToken) {
      return this.prisma.whatsAppDeliveryLog.create({
        data: {
          schoolId: params.schoolId,
          recipientPhone: params.recipientPhone,
          eventType: params.eventType,
          templateName: params.templateName,
          status: 'NOT_CONFIGURED',
          errorMessage: 'WhatsApp Business Cloud API credentials are not configured for this school',
          attempts: 0,
        },
      });
    }

    const url = `https://graph.facebook.com/v19.0/${cfg.phoneNumberId}/messages`;
    let status: 'SENT' | 'FAILED' = 'FAILED';
    let errorMessage: string | undefined;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          messaging_product: 'whatsapp',
          to: params.recipientPhone,
          type: 'template',
          template: {
            name: params.templateName,
            language: { code: 'en' },
            components: [
              {
                type: 'body',
                parameters: params.variables.map((text) => ({ type: 'text', text })),
              },
            ],
          },
        }),
      });
      if (!res.ok) {
        errorMessage = `Meta Graph API returned HTTP ${res.status}`;
      } else {
        status = 'SENT';
      }
    } catch (err: any) {
      errorMessage = err?.message || 'Network error calling WhatsApp Cloud API';
      this.logger.warn(`WhatsApp delivery failed for school ${params.schoolId}: ${errorMessage}`);
    }

    return this.prisma.whatsAppDeliveryLog.create({
      data: {
        schoolId: params.schoolId,
        recipientPhone: params.recipientPhone,
        eventType: params.eventType,
        templateName: params.templateName,
        status,
        errorMessage,
        attempts: 1,
      },
    });
  }
}
