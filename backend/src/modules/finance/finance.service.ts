import { randomUUID } from 'crypto';
import { Injectable, NotFoundException, BadRequestException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

const FEE_FREQUENCIES = new Set(['ONE_TIME', 'MONTHLY', 'QUARTERLY', 'HALF_YEARLY', 'YEARLY']);
const PAYMENT_METHODS = new Set(['CASH', 'BANK_TRANSFER', 'CHEQUE', 'CARD', 'ONLINE']);
const ACCOUNT_TYPES = new Set(['INCOME', 'EXPENSE']);

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  async getFeeStructures(schoolId: string, user?: any) {
    const where: any = { schoolId };
    if (!['SCHOOL_ADMIN', 'ACCOUNTANT'].includes(user?.role)) {
      where.isActive = true;
      const studentIds = await this.getStudentIdsForUser(user);
      if (!studentIds.length) return [];
      const students = await this.prisma.student.findMany({
        where: { id: { in: studentIds }, schoolId, deletedAt: null },
        select: { sectionId: true },
      });
      const sectionIds = Array.from(new Set(students.map((student) => student.sectionId).filter((id): id is string => Boolean(id))));
      const sections = sectionIds.length
        ? await this.prisma.section.findMany({
            where: { id: { in: sectionIds }, class: { schoolId }, deletedAt: null },
            select: { id: true, classId: true },
          })
        : [];
      const classIds = Array.from(new Set(sections.map((section) => section.classId)));
      where.OR = [{ classId: null }, ...(classIds.length ? [{ classId: { in: classIds } }] : [])];
    }
    return this.prisma.feeStructure.findMany({
      where,
      include: { class: { select: { name: true } } },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createFeeStructure(schoolId: string, data: any) {
    const name = String(data?.name || '').trim();
    const amount = Number(data?.amount);
    const frequency = String(data?.frequency || 'MONTHLY').trim().toUpperCase();
    if (!name) throw new BadRequestException('Fee structure name is required');
    if (!Number.isFinite(amount) || amount <= 0) throw new BadRequestException('Fee amount must be greater than zero');
    if (!FEE_FREQUENCIES.has(frequency)) throw new BadRequestException('Invalid fee frequency');
    if (data.classId) {
      const schoolClass = await this.prisma.class.findFirst({ where: { id: data.classId, schoolId, deletedAt: null } });
      if (!schoolClass) throw new NotFoundException('Class not found in this school');
    }
    return this.prisma.feeStructure.create({
      data: { name, amount, frequency, description: data.description?.trim() || null, classId: data.classId || null, schoolId },
    });
  }

  async getPaymentsForUser(user: any) {
    if (['SCHOOL_ADMIN', 'ACCOUNTANT'].includes(user?.role)) return this.getPayments(user.schoolId);
    const studentIds = await this.getStudentIdsForUser(user);
    if (!studentIds.length) return [];
    return this.prisma.feePayment.findMany({
      where: { schoolId: user.schoolId, studentId: { in: Array.from(new Set(studentIds)) } },
      include: {
        student: { select: { id: true, name: true, admissionNo: true, section: { select: { name: true, class: { select: { name: true } } } } } },
        feeStructure: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getPayments(schoolId: string) {
    return this.prisma.feePayment.findMany({
      where: {
        schoolId,
        student: { deletedAt: null },
      },
      include: {
        student: { select: { id: true, name: true, admissionNo: true, section: { select: { name: true, class: { select: { name: true } } } } } },
        feeStructure: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async collectFee(schoolId: string, data: any, idempotencyKey?: string) {
    const key = String(idempotencyKey || '').trim() || null;
    if (key && (!/^[A-Za-z0-9._:-]{8,128}$/.test(key))) {
      throw new BadRequestException('Invalid payment idempotency key');
    }

    const studentId = String(data?.studentId || '').trim();
    const amount = Number(data?.amountDue ?? data?.amount);
    const totalPaid = Number(data?.amountPaid);
    const discount = data?.discount === undefined || data?.discount === '' ? 0 : Number(data.discount);
    const fine = data?.fine === undefined || data?.fine === '' ? 0 : Number(data.fine);
    const method = String(data?.method || 'CASH').trim().toUpperCase();
    const dueDate = data?.dueDate ? new Date(data.dueDate) : null;
    const remarks = data?.remarks?.trim() || null;
    const feeStructureId = data?.feeStructureId || null;

    if (![amount, totalPaid, discount, fine].every(Number.isFinite)) throw new BadRequestException('Fee amounts must be valid numbers');
    if (amount <= 0) throw new BadRequestException('Amount due must be greater than zero');
    if (totalPaid < 0 || discount < 0 || fine < 0) throw new BadRequestException('Discount, fine and payment cannot be negative');
    if (discount > amount) throw new BadRequestException('Discount cannot exceed the amount due');
    if (!PAYMENT_METHODS.has(method)) throw new BadRequestException('Invalid payment method');
    const payable = amount - discount + fine;
    if (totalPaid > payable) throw new BadRequestException('Amount paid cannot exceed the final payable amount');
    if (dueDate && Number.isNaN(dueDate.getTime())) throw new BadRequestException('Invalid due date');

    const existingRequestMatches = (existing: any) => {
      const sameDueDate = (!existing.dueDate && !dueDate) ||
        (Boolean(existing.dueDate) && Boolean(dueDate) && new Date(existing.dueDate).getTime() === dueDate!.getTime());
      const matches =
        existing.schoolId === schoolId &&
        existing.studentId === studentId &&
        (existing.feeStructureId || null) === feeStructureId &&
        Number(existing.amount) === amount &&
        Number(existing.discount || 0) === discount &&
        Number(existing.fine || 0) === fine &&
        Number(existing.totalPaid) === totalPaid &&
        String(existing.method || '').toUpperCase() === method &&
        sameDueDate &&
        (existing.remarks || null) === remarks;
      if (!matches) {
        throw new ConflictException('This payment request key was already used for different payment details.');
      }
      return existing;
    };

    // A replay of an already committed payment returns the original receipt.
    if (key) {
      const existing = await this.prisma.feePayment.findUnique({ where: { idempotencyKey: key } });
      if (existing) return existingRequestMatches(existing);
    }

    const student = await this.prisma.student.findFirst({
      where: { id: studentId, schoolId, deletedAt: null },
      select: { id: true, sectionId: true },
    });
    if (!student) throw new NotFoundException('Student not found in this school');

    let structure: any = null;
    if (feeStructureId) {
      structure = await this.prisma.feeStructure.findFirst({
        where: { id: feeStructureId, schoolId, isActive: true },
      });
      if (!structure) throw new NotFoundException('Fee structure not found or inactive');
      if (structure.classId) {
        const section = student.sectionId
          ? await this.prisma.section.findFirst({
              where: { id: student.sectionId, class: { schoolId }, deletedAt: null },
              select: { classId: true },
            })
          : null;
        if (!section || structure.classId !== section.classId) {
          throw new BadRequestException("Selected fee structure is not assigned to this student's class");
        }
      }
    }

    const status = totalPaid >= payable ? 'PAID' : totalPaid > 0 ? 'PARTIAL' : 'PENDING';
    const receiptNo = `FEE-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${randomUUID().slice(0, 8).toUpperCase()}`;
    const paidDate = totalPaid > 0 ? new Date() : null;

    // The payment and ledger entry are committed together. A unique idempotency
    // key also makes an offline replay or network retry return the same receipt.
    try {
      return await this.prisma.$transaction(async (tx) => {
        const payment = await tx.feePayment.create({
          data: {
            amount,
            discount,
            fine,
            totalPaid,
            method,
            status,
            dueDate,
            paidDate,
            receiptNo,
            idempotencyKey: key,
            remarks,
            schoolId,
            studentId: student.id,
            feeStructureId: structure?.id || null,
          },
        });
        if (totalPaid > 0) {
          await tx.accountEntry.create({
            data: {
              type: 'INCOME',
              category: 'FEES',
              description: `Fee payment ${receiptNo}`,
              amount: totalPaid,
              date: paidDate!,
              reference: receiptNo,
              schoolId,
            },
          });
        }
        return payment;
      });
    } catch (error: any) {
      if (key && error?.code === 'P2002') {
        const existing = await this.prisma.feePayment.findUnique({ where: { idempotencyKey: key } });
        if (existing) return existingRequestMatches(existing);
      }
      throw error;
    }
  }

  async getAccountEntries(schoolId: string, query: any = {}) {
    const where: any = { schoolId };
    if (query.type) {
      const type = String(query.type).toUpperCase();
      if (!ACCOUNT_TYPES.has(type)) throw new BadRequestException('Invalid account entry type');
      where.type = type;
    }
    if (query.category) where.category = String(query.category).trim();
    if (query.from || query.to) {
      where.date = {};
      if (query.from) {
        const from = new Date(query.from);
        if (Number.isNaN(from.getTime())) throw new BadRequestException('Invalid from date');
        where.date.gte = from;
      }
      if (query.to) {
        const to = new Date(query.to);
        if (Number.isNaN(to.getTime())) throw new BadRequestException('Invalid to date');
        to.setHours(23, 59, 59, 999);
        where.date.lte = to;
      }
    }
    return this.prisma.accountEntry.findMany({ where, orderBy: { date: 'desc' } });
  }

  async createAccountEntry(schoolId: string, data: any) {
    const type = String(data?.type || '').trim().toUpperCase();
    const category = String(data?.category || '').trim();
    const description = String(data?.description || '').trim();
    const amount = Number(data?.amount);
    const date = data?.date ? new Date(data.date) : new Date();
    if (!ACCOUNT_TYPES.has(type)) throw new BadRequestException('Account type must be INCOME or EXPENSE');
    if (!category) throw new BadRequestException('Category is required');
    if (!description) throw new BadRequestException('Description is required');
    if (!Number.isFinite(amount) || amount <= 0) throw new BadRequestException('Account amount must be greater than zero');
    if (Number.isNaN(date.getTime())) throw new BadRequestException('Invalid account date');
    return this.prisma.accountEntry.create({ data: { type, category, description, amount, date, reference: data?.reference?.trim() || null, attachmentUrl: data?.attachmentUrl?.trim() || null, schoolId } });
  }

  async getFinanceSummary(schoolId: string, query: any = {}) {
    const entries = await this.getAccountEntries(schoolId, query);
    const paymentWhere: any = {
      schoolId,
      student: { deletedAt: null },
    };
    if (query.from || query.to) {
      paymentWhere.createdAt = {};
      if (query.from) paymentWhere.createdAt.gte = new Date(query.from);
      if (query.to) paymentWhere.createdAt.lte = new Date(`${query.to}T23:59:59.999Z`);
    }
    const payments = await this.prisma.feePayment.findMany({ where: paymentWhere, select: { totalPaid: true } });
    const feeIncome = payments.reduce((sum, payment) => sum + Number(payment.totalPaid || 0), 0);
    const incomeEntries = entries.filter((entry) => entry.type === 'INCOME').reduce((sum, entry) => sum + Number(entry.amount), 0);
    const expenses = entries.filter((entry) => entry.type === 'EXPENSE').reduce((sum, entry) => sum + Number(entry.amount), 0);
    const nonFeeIncome = Math.max(0, incomeEntries - feeIncome);
    return { feeIncome, otherIncome: nonFeeIncome, totalIncome: incomeEntries, totalExpenses: expenses, netBalance: incomeEntries - expenses, entryCount: entries.length };
  }

  private async getStudentIdsForUser(user: any): Promise<string[]> {
    if (!user?.schoolId) return [];
    if (user.role === 'STUDENT') {
      const student = await this.prisma.student.findFirst({ where: { schoolId: user.schoolId, email: user.email, deletedAt: null }, select: { id: true } });
      return student ? [student.id] : [];
    }
    if (user.role === 'PARENT') {
      const parent = await this.prisma.parent.findFirst({ where: { schoolId: user.schoolId, email: user.email, deletedAt: null }, select: { id: true } });
      if (!parent) return [];
      const links = await this.prisma.studentParent.findMany({ where: { parentId: parent.id, student: { schoolId: user.schoolId, deletedAt: null } }, select: { studentId: true } });
      return links.map((link) => link.studentId);
    }
    return [];
  }
}
