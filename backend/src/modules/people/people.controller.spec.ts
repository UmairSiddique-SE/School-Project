import { PeopleController } from './people.controller';

describe('PeopleController parent data scope', () => {
  const prisma = {
    user: { findFirst: jest.fn() },
    parent: { findFirst: jest.fn() },
  };
  let controller: PeopleController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new PeopleController({} as any, {} as any, prisma as any);
    prisma.user.findFirst.mockResolvedValue({
      id: 'parent-user-1',
      schoolId: 'school-1',
      role: 'PARENT',
    });
    prisma.parent.findFirst.mockResolvedValue(null);
  });

  it('only includes published exam results in a parent portal profile', async () => {
    await controller.getMe({
      id: 'parent-user-1',
      schoolId: 'school-1',
      role: 'PARENT',
    });

    expect(prisma.parent.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      include: expect.objectContaining({
        students: expect.objectContaining({
          include: expect.objectContaining({
            student: expect.objectContaining({
              include: expect.objectContaining({
                examResults: expect.objectContaining({
                  where: { exam: { isPublished: true, deletedAt: null } },
                }),
              }),
            }),
          }),
        }),
      }),
    }));
  });
});

describe('PeopleController student profile updates', () => {
  const peopleService = { updateStudent: jest.fn() };
  const prisma = { student: { findFirst: jest.fn() } };
  let controller: PeopleController;

  beforeEach(() => {
    jest.clearAllMocks();
    controller = new PeopleController(peopleService as any, {} as any, prisma as any);
    prisma.student.findFirst.mockResolvedValue({
      id: 'student-1',
      schoolId: 'school-1',
      admissionNo: 'ADM-2026-001',
      email: 'student@school.edu.pk',
      sectionId: 'section-1',
    });
    peopleService.updateStudent.mockResolvedValue({ id: 'student-1', name: 'Updated Student' });
  });

  it('allows a profile update when immutable admission identity fields are unchanged', async () => {
    const dto = {
      name: 'Updated Student',
      admissionNo: 'ADM-2026-001',
      email: 'student@school.edu.pk',
    };

    await expect(controller.updateStudent(
      { schoolId: 'school-1' },
      'student-1',
      dto,
    )).resolves.toEqual({ id: 'student-1', name: 'Updated Student' });

    expect(peopleService.updateStudent).toHaveBeenCalledWith('student-1', 'school-1', dto);
  });

  it('rejects attempts to change an existing admission number', async () => {
    await expect(controller.updateStudent(
      { schoolId: 'school-1' },
      'student-1',
      { name: 'Updated Student', admissionNo: 'ADM-CHANGED' },
    )).rejects.toThrow('Admission No cannot be changed after admission');
    expect(peopleService.updateStudent).not.toHaveBeenCalled();
  });

  it('rejects attempts to change a student login email', async () => {
    await expect(controller.updateStudent(
      { schoolId: 'school-1' },
      'student-1',
      { name: 'Updated Student', email: 'new-login@school.edu.pk' },
    )).rejects.toThrow('Student login email cannot be changed after admission');
    expect(peopleService.updateStudent).not.toHaveBeenCalled();
  });
});
