import { ConflictException } from '@nestjs/common';
import { PeopleService } from './people.service';
import { PeopleController } from './people.controller';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';

describe('PeopleService payroll duplicate prevention', () => {
  let prisma: any;
  let service: PeopleService;

  const teacher = {
    id: 'teacher-1',
    schoolId: 'school-1',
    name: 'Ali Teacher',
    employeeNo: 'EMP-2026-0001',
    salary: 50000,
  };

  beforeEach(() => {
    prisma = {
      teacher: { findFirst: jest.fn().mockResolvedValue(teacher) },
      staff: { findFirst: jest.fn() },
      $transaction: jest.fn(),
    };
    service = new PeopleService(prisma as any);
  });

  it('links the salary ledger entry to the payroll row in the same transaction', async () => {
    const payroll = { id: 'payroll-1', isPaid: true, netSalary: 52000 };
    const tx = {
      payroll: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(payroll),
        update: jest.fn(),
      },
      accountEntry: { create: jest.fn().mockResolvedValue({ id: 'entry-1' }) },
    };
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    const result = await service.payTeacherSalary('teacher-1', 'school-1', {
      month: 12,
      year: 2026,
      basicSalary: 50000,
      allowances: 5000,
      deductions: 3000,
    });

    expect(result).toBe(payroll);
    expect(tx.payroll.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        schoolId: 'school-1',
        teacherId: 'teacher-1',
        month: 12,
        year: 2026,
        isPaid: true,
      }),
    }));
    expect(tx.accountEntry.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        type: 'EXPENSE',
        category: 'SALARY',
        amount: 52000,
        schoolId: 'school-1',
        payrollId: 'payroll-1',
      }),
    }));
  });

  it('does not create a second ledger entry for an already-paid month', async () => {
    const tx = {
      payroll: {
        findFirst: jest.fn().mockResolvedValue({ id: 'payroll-1', isPaid: true }),
        create: jest.fn(),
        update: jest.fn(),
      },
      accountEntry: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    await expect(service.payTeacherSalary('teacher-1', 'school-1', {
      month: 12,
      year: 2026,
      basicSalary: 50000,
    })).rejects.toBeInstanceOf(ConflictException);

    expect(tx.accountEntry.create).not.toHaveBeenCalled();
  });

  it('converts a concurrent unique-constraint race into a safe conflict', async () => {
    prisma.$transaction.mockRejectedValue({ code: 'P2002' });

    await expect(service.payTeacherSalary('teacher-1', 'school-1', {
      month: 12,
      year: 2026,
      basicSalary: 50000,
    })).rejects.toThrow('Salary has already been paid for this teacher and month');
  });

  it('does not pay a teacher from another school', async () => {
    prisma.teacher.findFirst.mockResolvedValue(null);

    await expect(service.payTeacherSalary('teacher-from-other-school', 'school-1', {
      month: 12,
      year: 2026,
      basicSalary: 50000,
    })).rejects.toThrow('Teacher not found');

    expect(prisma.teacher.findFirst).toHaveBeenCalledWith({
      where: { id: 'teacher-from-other-school', schoolId: 'school-1', deletedAt: null },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it('pays a staff member and links the payroll row to one ledger entry atomically', async () => {
    const staff = {
      id: 'staff-1',
      schoolId: 'school-1',
      name: 'Sara Accountant',
      employeeNo: 'STAFF-2026-0001',
      salary: 40000,
    };
    prisma.staff.findFirst.mockResolvedValue(staff);
    const payroll = { id: 'staff-payroll-1', isPaid: true, netSalary: 43000 };
    const tx = {
      payroll: {
        findFirst: jest.fn().mockResolvedValue(null),
        create: jest.fn().mockResolvedValue(payroll),
        update: jest.fn(),
      },
      accountEntry: { create: jest.fn().mockResolvedValue({ id: 'staff-entry-1' }) },
    };
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    const result = await service.payStaffSalary('staff-1', 'school-1', {
      month: 12,
      year: 2026,
      basicSalary: 40000,
      allowances: 5000,
      deductions: 2000,
    });

    expect(result).toBe(payroll);
    expect(prisma.staff.findFirst).toHaveBeenCalledWith({
      where: { id: 'staff-1', schoolId: 'school-1', deletedAt: null },
    });
    expect(tx.payroll.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        schoolId: 'school-1',
        staffId: 'staff-1',
        teacherId: null,
        month: 12,
        year: 2026,
        isPaid: true,
      }),
    }));
    expect(tx.accountEntry.create).toHaveBeenCalledWith(expect.objectContaining({
      data: expect.objectContaining({
        type: 'EXPENSE',
        category: 'SALARY',
        amount: 43000,
        schoolId: 'school-1',
        payrollId: 'staff-payroll-1',
      }),
    }));
  });

  it('prevents paying the same staff member twice for the same month', async () => {
    prisma.staff.findFirst.mockResolvedValue({
      id: 'staff-1', schoolId: 'school-1', name: 'Sara Accountant', employeeNo: 'STAFF-2026-0001', salary: 40000,
    });
    const tx = {
      payroll: {
        findFirst: jest.fn().mockResolvedValue({ id: 'staff-payroll-1', isPaid: true }),
        create: jest.fn(),
        update: jest.fn(),
      },
      accountEntry: { create: jest.fn() },
    };
    prisma.$transaction.mockImplementation(async (callback: any) => callback(tx));

    await expect(service.payStaffSalary('staff-1', 'school-1', {
      month: 12, year: 2026, basicSalary: 40000,
    })).rejects.toBeInstanceOf(ConflictException);

    expect(tx.accountEntry.create).not.toHaveBeenCalled();
  });


  it('exposes staff and teacher salary payment to school admins and accountants', () => {
    expect(Reflect.getMetadata(ROLES_KEY, PeopleController.prototype.payStaffSalary))
      .toEqual(expect.arrayContaining(['SCHOOL_ADMIN', 'ACCOUNTANT']));
    expect(Reflect.getMetadata(ROLES_KEY, PeopleController.prototype.payTeacherSalary))
      .toEqual(expect.arrayContaining(['SCHOOL_ADMIN', 'ACCOUNTANT']));
  });

  it('passes the authenticated school ID to the staff payroll service', async () => {
    const peopleService = {
      payStaffSalary: jest.fn().mockResolvedValue({ id: 'staff-payroll-1' }),
    };
    const controller = new PeopleController(peopleService as any, {} as any, {} as any);

    const result = await controller.payStaffSalary(
      { schoolId: 'school-1' },
      'staff-1',
      { month: 12, year: 2026 },
    );

    expect(result).toEqual({ id: 'staff-payroll-1' });
    expect(peopleService.payStaffSalary).toHaveBeenCalledWith(
      'staff-1',
      'school-1',
      { month: 12, year: 2026 },
    );
  });

});
