import { Injectable, Logger } from '@nestjs/common';

export type WhatsAppEventType =
  | 'ABSENCE_ALERT'
  | 'LATE_ARRIVAL'
  | 'FEE_REMINDER'
  | 'PAYMENT_CONFIRMATION'
  | 'HOMEWORK_NOTICE'
  | 'EXAM_RESULT'
  | 'SCHOOL_NOTICE';

export interface WhatsAppSchoolConfig {
  schoolId: string;
  phoneNumberId?: string;
  accessToken?: string;
  isEnabled: boolean;
}

export interface WhatsAppDeliveryLog {
  id: string;
  schoolId: string;
  recipientPhone: string;
  eventType: WhatsAppEventType;
  templateName: string;
  status: 'SENT' | 'FAILED' | 'NOT_CONFIGURED';
  errorMessage?: string;
  attempts: number;
  createdAt: string;
}

@Injectable()
export class WhatsAppCloudService {
  private readonly logger = new Logger(WhatsAppCloudService.name);
  private configs = new Map<string, WhatsAppSchoolConfig>();
  private logs: WhatsAppDeliveryLog[] = [];

  setSchoolConfig(schoolId: string, cfg: Omit<WhatsAppSchoolConfig, 'schoolId'>) {
    const next: WhatsAppSchoolConfig = { schoolId, ...cfg };
    this.configs.set(schoolId, next);
    return {
      schoolId,
      isEnabled: next.isEnabled,
      hasPhoneNumberId: Boolean(next.phoneNumberId),
      hasAccessToken: Boolean(next.accessToken),
    };
  }

  getSchoolConfig(schoolId: string) {
    const cfg = this.configs.get(schoolId);
    return {
      schoolId,
      isEnabled: cfg?.isEnabled ?? false,
      hasPhoneNumberId: Boolean(cfg?.phoneNumberId),
      hasAccessToken: Boolean(cfg?.accessToken),
    };
  }

  getDeliveryLogs(schoolId: string) {
    return this.logs.filter((l) => l.schoolId === schoolId).slice(-100).reverse();
  }

  async sendTemplateMessage(params: {
    schoolId: string;
    recipientPhone: string;
    eventType: WhatsAppEventType;
    templateName: string;
    variables: string[];
  }): Promise<WhatsAppDeliveryLog> {
    const cfg = this.configs.get(params.schoolId);
    const baseLog: WhatsAppDeliveryLog = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      schoolId: params.schoolId,
      recipientPhone: params.recipientPhone,
      eventType: params.eventType,
      templateName: params.templateName,
      status: 'NOT_CONFIGURED',
      attempts: 0,
      createdAt: new Date().toISOString(),
    };

    if (!cfg?.isEnabled || !cfg.phoneNumberId || !cfg.accessToken) {
      baseLog.errorMessage = 'WhatsApp Business Cloud API credentials are not configured for this school';
      this.logs.push(baseLog);
      return baseLog;
    }

    const url = `https://graph.facebook.com/v19.0/${cfg.phoneNumberId}/messages`;
    try {
      baseLog.attempts = 1;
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
        baseLog.status = 'FAILED';
        baseLog.errorMessage = `Meta Graph API returned HTTP ${res.status}`;
      } else {
        baseLog.status = 'SENT';
      }
    } catch (err: any) {
      baseLog.status = 'FAILED';
      baseLog.errorMessage = err?.message || 'Network error calling WhatsApp Cloud API';
      this.logger.warn(`WhatsApp delivery failed for school ${params.schoolId}: ${baseLog.errorMessage}`);
    }

    this.logs.push(baseLog);
    return baseLog;
  }
}
