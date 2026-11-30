import { NotFoundException } from '@nestjs/common';
import { FinanceService } from './finance.service';

describe('FinanceService tenant isolation', () => {
  const prisma = {
    student: { findFirst: jest.fn() },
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
});
