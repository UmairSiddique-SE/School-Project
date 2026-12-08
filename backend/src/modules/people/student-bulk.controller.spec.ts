import { BadRequestException } from '@nestjs/common';
import { StudentBulkController } from './student-bulk.controller';

describe('StudentBulkController CSV import validation', () => {
  let peopleService: { createStudent: jest.Mock };
  let planLimitService: { assertStudentCapacity: jest.Mock };
  let prisma: {
    section: { findMany: jest.Mock };
    student: { findMany: jest.Mock; groupBy: jest.Mock };
    user: { findMany: jest.Mock };
  };
  let controller: StudentBulkController;

  const validRow = (overrides: Record<string, unknown> = {}) => ({
    name: 'Ali Khan',
    sectionId: 'section-1',
    fatherName: 'Ahmed Khan',
    fatherMobile1: '03001234567',
    address: 'Main Road, Lahore',
    gender: 'MALE',
    session: '2026-2027',
    ...overrides,
  });

  beforeEach(() => {
    peopleService = { createStudent: jest.fn().mockImplementation(async (_schoolId, row) => ({ student: { name: row.name } })) };
    planLimitService = { assertStudentCapacity: jest.fn().mockResolvedValue(undefined) };
    prisma = {
      section: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'section-1', capacity: 30 },
        ]),
      },
      student: {
        findMany: jest.fn().mockResolvedValue([]),
        groupBy: jest.fn().mockResolvedValue([{ sectionId: 'section-1', _count: { _all: 5 } }]),
      },
      user: { findMany: jest.fn().mockResolvedValue([]) },
    };
    controller = new StudentBulkController(
      peopleService as any,
      planLimitService as any,
      prisma as any,
    );
  });

  it('rejects the whole CSV before creating any students when a row is invalid', async () => {
    await expect(controller.importStudents(
      { schoolId: 'school-1' },
      { students: [validRow(), validRow({ fatherName: '' })] },
    )).rejects.toThrow(BadRequestException);

    expect(peopleService.createStudent).not.toHaveBeenCalled();
    expect(planLimitService.assertStudentCapacity).not.toHaveBeenCalled();
  });

  it('rejects sections outside the authenticated school before creating records', async () => {
    prisma.section.findMany.mockResolvedValue([]);

    try {
      await controller.importStudents(
        { schoolId: 'school-1' },
        { students: [validRow()] },
      );
      throw new Error('Expected section validation to fail');
    } catch (error) {
      expect((error as BadRequestException).getResponse()).toMatchObject({
        errors: expect.arrayContaining([
          expect.objectContaining({ field: 'sectionId', message: 'Selected section does not belong to this school or is archived.' }),
        ]),
      });
    }

    expect(prisma.section.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        class: { schoolId: 'school-1', deletedAt: null },
      }),
    }));
    expect(peopleService.createStudent).not.toHaveBeenCalled();
  });

  it('rejects duplicate admission numbers, emails and B-Form numbers within the same CSV', async () => {
    const duplicate = validRow({
      name: 'Sara Khan',
      admissionNo: 'ADM-2026-0099',
      email: 'same@example.test',
      bFormNumber: '3520212345671',
    });
    const first = validRow({
      admissionNo: 'ADM-2026-0099',
      email: 'same@example.test',
      bFormNumber: '3520212345671',
    });

    await expect(controller.importStudents(
      { schoolId: 'school-1' },
      { students: [first, duplicate] },
    )).rejects.toThrow('CSV validation failed. No students were imported.');

    expect(peopleService.createStudent).not.toHaveBeenCalled();
  });

  it('checks the whole batch against section capacity before creating records', async () => {
    prisma.section.findMany.mockResolvedValue([
      { id: 'section-1', capacity: 6 },
    ]);
    prisma.student.groupBy.mockResolvedValue([{ sectionId: 'section-1', _count: { _all: 5 } }]);

    try {
      await controller.importStudents(
        { schoolId: 'school-1' },
        { students: [validRow(), validRow({ name: 'Sara Khan' })] },
      );
      throw new Error('Expected section capacity validation to fail');
    } catch (error) {
      expect((error as BadRequestException).getResponse()).toMatchObject({
        errors: expect.arrayContaining([
          expect.objectContaining({ field: 'sectionId', message: expect.stringContaining('cannot accept 2 more') }),
        ]),
      });
    }

    expect(peopleService.createStudent).not.toHaveBeenCalled();
  });

  it('checks plan capacity once for the full batch and returns created for the UI', async () => {
    const result = await controller.importStudents(
      { schoolId: 'school-1' },
      { students: [validRow(), validRow({ name: 'Sara Khan' })] },
    );

    expect(planLimitService.assertStudentCapacity).toHaveBeenCalledWith('school-1', 2);
    expect(peopleService.createStudent).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({
      total: 2,
      created: 2,
      imported: 2,
      failed: 0,
      notProcessed: 0,
      errors: [],
    });
  });

  it('rejects B-Form, admission number and email values already used in the school database', async () => {
    prisma.student.findMany
      .mockResolvedValueOnce([{ bFormNumber: '35202-1234567-1' }])
      .mockResolvedValueOnce([{ admissionNo: 'ADM-2026-0099' }]);
    prisma.user.findMany.mockResolvedValue([{ email: 'same@example.test' }]);

    await expect(controller.importStudents(
      { schoolId: 'school-1' },
      { students: [validRow({
        bFormNumber: '3520212345671',
        admissionNo: 'ADM-2026-0099',
        email: 'SAME@example.test',
      })] },
    )).rejects.toThrow('CSV validation failed. No students were imported.');

    expect(peopleService.createStudent).not.toHaveBeenCalled();
  });

  it('does not start importing when the plan cannot fit the complete batch', async () => {
    planLimitService.assertStudentCapacity.mockRejectedValue(
      new BadRequestException('Plan student limit exceeded'),
    );

    await expect(controller.importStudents(
      { schoolId: 'school-1' },
      { students: [validRow(), validRow({ name: 'Sara Khan' })] },
    )).rejects.toThrow('Plan student limit exceeded');

    expect(planLimitService.assertStudentCapacity).toHaveBeenCalledWith('school-1', 2);
    expect(peopleService.createStudent).not.toHaveBeenCalled();
  });

  it('reports partial database failures without hiding already-created records', async () => {
    peopleService.createStudent
      .mockResolvedValueOnce({ student: { name: 'Ali Khan' } })
      .mockRejectedValueOnce(new Error('Duplicate admission number'));

    const result = await controller.importStudents(
      { schoolId: 'school-1' },
      { students: [validRow(), validRow({ name: 'Sara Khan' }), validRow({ name: 'Usman Khan' })] },
    );

    expect(result).toMatchObject({
      total: 3,
      created: 1,
      imported: 1,
      failed: 1,
      notProcessed: 1,
      errors: [{ row: 3, message: 'Duplicate admission number' }],
    });
    expect(peopleService.createStudent).toHaveBeenCalledTimes(2);
  });
});
