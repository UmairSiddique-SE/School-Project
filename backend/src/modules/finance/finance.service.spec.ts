import { ConflictException, NotFoundException } from '@nestjs/common';
import { FinanceService } from './finance.service';

describe('FinanceService tenant isolation and payment safety', () => {
  const prisma = {
    student: { findFirst: jest.fn() },
    feeStructure: { findMany: jest.fn(), findFirst: jest.fn() },
    feePayment: { findMany: jest.fn(), findUnique: jest.fn() },
    accountEntry: { findMany: jest.fn() },
    section: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  let service: FinanceService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new FinanceService(prisma as any);
  });

  it('cannot collect a fee for a student ID from another school', async () => {
    prisma.student.findFirst.mockResolvedValue(null);

    await expect(service.collectFee('school-a', {
      studentId: 'school-b-student',
      amount: 1000,
      amountPaid: 500,
      method: 'CASH',
    })).rejects.toBeInstanceOf(NotFoundException);

    expect(prisma.student.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        id: 'school-b-student',
        schoolId: 'school-a',
        deletedAt: null,
      }),
    }));
  });

  it('gives accountants access to their school fee structures and payments', async () => {
    prisma.feeStructure.findMany.mockResolvedValue([]);
    prisma.feePayment.findMany.mockResolvedValue([]);

    await service.getFeeStructures('school-a', { role: 'ACCOUNTANT', schoolId: 'school-a' });
    await service.getPaymentsForUser({ role: 'ACCOUNTANT', schoolId: 'school-a' });

    expect(prisma.feeStructure.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { schoolId: 'school-a' },
    }));
    expect(prisma.student.findFirst).not.toHaveBeenCalled();
    expect(prisma.feePayment.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { schoolId: 'school-a', student: { deletedAt: null } },
    }));
  });

  it('stores a payment idempotency key with the receipt and matching ledger entry in one transaction', async () => {
    prisma.feePayment.findUnique.mockResolvedValue(null);
    prisma.student.findFirst.mockResolvedValue({ id: 'student-a', sectionId: null });
    const createdPayment = { id: 'payment-a', receiptNo: 'FEE-20261207-ABC12345' };
    const tx = {
      feePayment: { create: jest.fn().mockResolvedValue(createdPayment) },
      accountEntry: { create: jest.fn().mockResolvedValue({ id: 'entry-a' }) },
    };
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    const result = await service.collectFee('school-a', {
      studentId: 'student-a',
      amount: 1000,
      amountPaid: 500,
      method: 'CASH',
      remarks: 'December fee',
    }, 'fee-request-123');

    expect(result).toBe(createdPayment);
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
    expect(tx.feePayment.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        idempotencyKey: 'fee-request-123',
        schoolId: 'school-a',
        studentId: 'student-a',
        amount: 1000,
        totalPaid: 500,
        status: 'PARTIAL',
      }),
    }));
    expect(tx.accountEntry.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        type: 'INCOME',
        category: 'FEES',
        amount: 500,
        schoolId: 'school-a',
      }),
    }));
  });

  it('returns the original receipt instead of creating a duplicate payment on replay', async () => {
    const existing = {
      id: 'payment-a',
      schoolId: 'school-a',
      studentId: 'student-a',
      feeStructureId: null,
      amount: 1000,
      discount: 0,
      fine: 0,
      totalPaid: 500,
      method: 'CASH',
      dueDate: null,
      remarks: null,
      receiptNo: 'FEE-20261207-ABC12345',
    };
    prisma.feePayment.findUnique.mockResolvedValue(existing);

    const result = await service.collectFee('school-a', {
      studentId: 'student-a',
      amount: 1000,
      amountPaid: 500,
      method: 'CASH',
    }, 'fee-request-123');

    expect(result).toBe(existing);
    expect(prisma.student.findFirst).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('rejects reuse of a payment key with different payment details', async () => {
    prisma.feePayment.findUnique.mockResolvedValue({
      id: 'payment-a',
      schoolId: 'school-a',
      studentId: 'student-a',
      feeStructureId: null,
      amount: 1000,
      discount: 0,
      fine: 0,
      totalPaid: 500,
      method: 'CASH',
      dueDate: null,
      remarks: null,
    });

    await expect(service.collectFee('school-a', {
      studentId: 'student-a',
      amount: 1500,
      amountPaid: 500,
      method: 'CASH',
    }, 'fee-request-123')).rejects.toBeInstanceOf(ConflictException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('recovers a concurrent duplicate insert by returning the already-created receipt', async () => {
    const existing = {
      id: 'payment-a',
      schoolId: 'school-a',
      studentId: 'student-a',
      feeStructureId: null,
      amount: 1000,
      discount: 0,
      fine: 0,
      totalPaid: 500,
      method: 'CASH',
      dueDate: null,
      remarks: null,
    };
    prisma.feePayment.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(existing);
    prisma.student.findFirst.mockResolvedValue({ id: 'student-a', sectionId: null });
    prisma.$transaction.mockRejectedValue({ code: 'P2002' });

    const result = await service.collectFee('school-a', {
      studentId: 'student-a',
      amount: 1000,
      amountPaid: 500,
      method: 'CASH',
    }, 'fee-request-123');

    expect(result).toBe(existing);
    expect(prisma.feePayment.findUnique).toHaveBeenCalledTimes(2);
  });
});
