import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { MailService } from '../mail/mail.service';
import { PrismaService } from '../database/prisma.service';

const DAY_MS = 24 * 60 * 60 * 1000;
const FOREVER_DATE = new Date('9999-12-31T23:59:59.999Z');

@Injectable()
export class PaymentLifecycleService {

  constructor(private readonly prisma: PrismaService, private readonly mailService: MailService) {}

  async syncExpiredSubscriptions() {
    const now = new Date();
    const expired = await this.prisma.subscription.findMany({
      where: { status: 'ACTIVE', endDate: { lte: now } },
      select: { schoolId: true },
    });
    if (!expired.length) return { count: 0 };
    const schoolIds = expired.map((s) => s.schoolId);
    await this.prisma.$transaction([
      this.prisma.subscription.updateMany({
        where: { schoolId: { in: schoolIds }, status: 'ACTIVE', endDate: { lte: now } },
        data: { status: 'EXPIRED' },
      }),
      this.prisma.school.updateMany({
        where: { id: { in: schoolIds }, deletedAt: null },
        data: { isActive: false },
      }),
    ]);
    return { count: schoolIds.length };
  }

  async approvePayment(id: string, actor?: any) {
    const result = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.onboardingPayment.findUnique({
        where: { id },
        include: { school: { select: { id: true, name: true, slug: true } } },
      });
      if (!payment) throw new NotFoundException('Payment not found');
      if (payment.status !== 'PENDING') throw new BadRequestException('Only pending payments can be approved');

      const plan = await tx.platformPlan.findUnique({ where: { planKey: payment.plan } });
      if (!plan || !plan.isActive) throw new BadRequestException('The selected subscription plan is unavailable');
      if (Number(payment.amount) !== Number(plan.price)) {
        throw new BadRequestException(`Payment amount does not match the current ${plan.name} plan price`);
      }

      const now = new Date();
      const updatedPayment = await tx.onboardingPayment.updateMany({
        where: { id, status: 'PENDING' },
        data: { status: 'APPROVED', reviewedAt: now },
      });
      if (updatedPayment.count !== 1) throw new BadRequestException('Payment was already reviewed');

      // New registrations remain locked until their pending school request is
      // separately approved. For an already-approved school, an approved renewal
      // payment reactivates the subscription and restores the School Admin account.
      const schoolRequest = await tx.schoolRequest.findFirst({
        where: { subdomain: payment.school.slug },
        orderBy: { createdAt: 'desc' },
        select: { status: true },
      });
      if (schoolRequest?.status === 'APPROVED') {
        const startDate = now;
        const endDate = this.calculateEndDate(startDate, plan.period);
        await tx.subscription.update({
          where: { schoolId: payment.schoolId },
          data: {
            plan: plan.planKey,
            status: 'ACTIVE',
            startDate,
            endDate,
            amount: plan.price,
            currency: plan.currency,
          },
        });
        await tx.school.update({
          where: { id: payment.schoolId },
          data: { isActive: true },
        });
        await tx.user.updateMany({
          where: { schoolId: payment.schoolId, role: 'SCHOOL_ADMIN', deletedAt: null },
          data: { isActive: true },
        });
      }

      if (actor?.id) {
        await tx.auditLog.create({
          data: {
            action: 'PAYMENT_APPROVED',
            entity: 'OnboardingPayment',
            entityId: id,
            after: schoolRequest?.status === 'APPROVED'
              ? `Approved renewal payment of ${plan.currency} ${plan.price} for ${payment.school.name}; subscription renewed through ${this.calculateEndDate(now, plan.period).toISOString().slice(0, 10)}.`
              : `Approved ${plan.name} payment of ${plan.currency} ${plan.price} for ${payment.school.name}. School remains pending until request approval.`,
            schoolId: payment.schoolId,
            userId: actor.id,
          },
        });
      }

      return tx.onboardingPayment.findUnique({
        where: { id },
        include: { school: { select: { name: true, slug: true, isActive: true } } },
      });
    });

    try {
      const schoolAdmin = await this.prisma.user.findFirst({
        where: { schoolId: result?.schoolId, role: 'SCHOOL_ADMIN', deletedAt: null },
        select: { email: true },
      });
      if (result && schoolAdmin?.email && result.school?.name) {
        await this.mailService.sendPaymentReviewUpdate(schoolAdmin.email, result.school.name, 'APPROVED');
      }
    } catch {
      // Payment approval is persisted even if notification delivery is temporarily unavailable.
    }
    return result;
  }

  async rejectPayment(id: string, actor?: any) {
    const result = await this.prisma.$transaction(async (tx) => {
      const payment = await tx.onboardingPayment.findUnique({
        where: { id },
        include: { school: { select: { id: true, name: true } } },
      });
      if (!payment) throw new NotFoundException('Payment not found');
      if (payment.status !== 'PENDING') throw new BadRequestException('Only pending payments can be rejected');
      const now = new Date();
      const rejected = await tx.onboardingPayment.updateMany({
        where: { id, status: 'PENDING' },
        data: { status: 'REJECTED', reviewedAt: now },
      });
      if (rejected.count !== 1) throw new BadRequestException('Payment was already reviewed');
      if (actor?.id) {
        await tx.auditLog.create({
          data: {
            action: 'PAYMENT_REJECTED',
            entity: 'OnboardingPayment',
            entityId: id,
            after: `Rejected ${payment.amount} ${payment.school.name} payment for ${payment.plan}`,
            schoolId: payment.schoolId,
            userId: actor.id,
          },
        });
      }
      const users = await tx.user.findMany({
        where: { schoolId: payment.schoolId, isActive: true },
        select: { id: true },
      });
      if (users.length) {
        await tx.notification.createMany({
          data: users.map((user) => ({
            type: 'PAYMENT',
            title: 'Payment rejected',
            message: `Your ${payment.plan} subscription payment was rejected. Please review the payment details and submit a new payment.`,
            schoolId: payment.schoolId,
            userId: user.id,
          })),
        });
      }
      return tx.onboardingPayment.findUnique({
        where: { id },
        include: { school: { select: { name: true, slug: true, isActive: true } } },
      });
    });

    try {
      const schoolAdmin = await this.prisma.user.findFirst({
        where: { schoolId: result?.schoolId, role: 'SCHOOL_ADMIN', deletedAt: null },
        select: { email: true },
      });
      if (result && schoolAdmin?.email && result.school?.name) {
        await this.mailService.sendPaymentReviewUpdate(schoolAdmin.email, result.school.name, 'REJECTED');
      }
    } catch {
      // Payment rejection is persisted even if notification delivery is temporarily unavailable.
    }
    return result;
  }

  private calculateEndDate(start: Date, period: string): Date {
    const normalized = (period || '').trim().toLowerCase();
    if (normalized === 'forever') return new Date(FOREVER_DATE);
    if (normalized === 'per month' || normalized === 'monthly' || normalized === 'month') {
      const end = new Date(start);
      end.setMonth(end.getMonth() + 1);
      return end;
    }
    const monthMatch = normalized.match(/(\d+)\s*month/);
    if (monthMatch) {
      const end = new Date(start);
      end.setMonth(end.getMonth() + Number(monthMatch[1]));
      return end;
    }
    const dayMatch = normalized.match(/(\d+)\s*day/);
    if (dayMatch) return new Date(start.getTime() + Number(dayMatch[1]) * DAY_MS);
    if (normalized.includes('year')) {
      const end = new Date(start);
      end.setFullYear(end.getFullYear() + Number(normalized.match(/\d+/)?.[0] || 1));
      return end;
    }
    if (normalized === 'free trial' || normalized === 'trial') return new Date(start.getTime() + 3 * DAY_MS);
    throw new BadRequestException('Unsupported subscription period');
  }
}
