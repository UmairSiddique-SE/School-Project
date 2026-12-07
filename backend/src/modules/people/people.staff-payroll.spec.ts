import { ConflictException, NotFoundException } from '@nestjs/common';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { PeopleController } from './people.controller';
import { PeopleService } from './people.service';

describe('Staff payroll', () => {
  let prisma: any;
  let service: PeopleService;

  const staffMember = {
    id: 'staff-1',
    schoolId: 'school-1',
    name: 'Sara Accountant',
    employeeNo: 'STF-001',
    salary: 45000,
  };

  beforeEach(() => {
    prisma = {
      staff: {
        findFirst: jest.fn().mockResolvedValue(staffMember),
        findMany: jest.fn().mockResolvedValue([staffMember]),
      },
      teacher: {
        findMany: jest.fn().mockResolvedValue([]),
      },
      $transaction: jest.fn(),
    };
    service = new PeopleService(prisma as any);
  });

  it('pays a staff member and links the expense ledger entry to the payroll record', async () => {
    const payroll = { id: 'payroll-staff-1', isPaid: true, netSalary: 47000 };
    const tx = {
      payroll: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(payroll),
        update: jest.fn(),
      },
      accountEntry: { create: jest.fn().mockResolvedValue({ id: 'entry-staff-1' }) },
    };
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    const result = await service.payStaffSalary('staff-1', 'school-1', {
      month: 12,
      year: 2026,
      basicSalary: 45000,
      allowances: 3000,
      deductions: 1000,
    });

    expect(result).toBe(payroll);
    expect(tx.payroll.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        schoolId: 'school-1',
        staffId: 'staff-1',
        month: 12,
        year: 2026,
        isPaid: true,
      }),
    }));
    expect(tx.accountEntry.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        category: 'SALARY',
        amount: 47000,
        schoolId: 'school-1',
        payrollId: 'payroll-staff-1',
      }),
    }));
  });

  it('blocks duplicate staff salary payments for an already-paid month', async () => {
    const tx = {
      payroll: { findFirst: jest.fn().mockResolvedValue({ id: 'payroll-staff-1', isPaid: true }) },
      accountEntry: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    await expect(service.payStaffSalary('staff-1', 'school-1', {
      month: 12,
      year: 2026,
      basicSalary: 45000,
    })).rejects.toBeInstanceOf(ConflictException);
    expect(tx.accountEntry.create).not.toHaveBeenCalled();
  });

  it('converts concurrent staff payroll inserts into a safe conflict', async () => {
    prisma.$transaction.mockRejectedValue({ code: 'P2002' });

    await expect(service.payStaffSalary('staff-1', 'school-1', {
      month: 12,
      year: 2026,
      basicSalary: 45000,
    })).rejects.toThrow('Salary has already been paid for this staff member and month');
  });

  it('does not pay a staff member from another school', async () => {
    prisma.staff.findFirst.mockResolvedValue(null);

    await expect(service.payStaffSalary('other-school-staff', 'school-1', {
      month: 12,
      year: 2026,
      basicSalary: 45000,
    })).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('returns recent payroll history for staff and teacher rows', async () => {
    prisma.staff.findMany.mockResolvedValue([{ ...staffMember, payrolls: [{ id: 'p1', month: 12, year: 2026 }] }]);
    prisma.teacher.findMany.mockResolvedValue([{ id: 'teacher-1', employeeNo: 'EMP-001', name: 'Ali Teacher', email: 'ali@example.com', payrolls: [{ id: 'p2', month: 12, year: 2026 }] }]);

    const result = await service.getStaff('school-1');

    expect(prisma.staff.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { schoolId: 'school-1', deletedAt: null },
      include: { payrolls: expect.objectContaining({ take: 6 }) },
    }));
    expect(result).toHaveLength(2);
    expect(result[1]).toMatchObject({ designation: 'Teacher', payrolls: [{ id: 'p2' }] });
  });

  it('allows accountants to view staff and process staff/teacher salary payments', () => {
    expect(Reflect.getMetadata(ROLES_KEY, PeopleController.prototype.getStaff)).toContain('ACCOUNTANT');
    expect(Reflect.getMetadata(ROLES_KEY, PeopleController.prototype.payStaffSalary)).toContain('ACCOUNTANT');
    expect(Reflect.getMetadata(ROLES_KEY, PeopleController.prototype.payTeacherSalary)).toContain('ACCOUNTANT');
  });
});
