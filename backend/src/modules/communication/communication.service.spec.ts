import { ForbiddenException } from '@nestjs/common';
import { CommunicationService } from './communication.service';

describe('CommunicationService access control', () => {
  const prisma: any = {
    student: { findFirst: jest.fn() },
    user: { findFirst: jest.fn() },
    parent: { findFirst: jest.fn() },
    teacher: { findFirst: jest.fn() },
    section: { findFirst: jest.fn() },
    communicationThread: { findMany: jest.fn() },
  };
  let service: CommunicationService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new CommunicationService(prisma);
  });

  it('prevents a parent from opening a thread for a student they are not linked to', async () => {
    prisma.student.findFirst.mockResolvedValue({ id: 'student-1', sectionId: 'section-1' });
    prisma.parent.findFirst.mockResolvedValue(null);
    await expect(service.createThread('school-1', {
      id: 'parent-user-1', email: 'parent@example.com', role: 'PARENT',
    }, {
      studentId: 'student-1',
      subject: 'Attendance',
    })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.parent.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ userId: 'parent-user-1', schoolId: 'school-1' }),
    }));
  });

  it('limits parent inbox queries to the authenticated parent account', async () => {
    prisma.communicationThread.findMany.mockResolvedValue([]);
    await service.listThreads('school-1', { id: 'parent-user-1', role: 'PARENT' });
    expect(prisma.communicationThread.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: { schoolId: 'school-1', parentUserId: 'parent-user-1' },
    }));
  });

  it('rejects unsupported roles instead of silently returning an empty inbox', async () => {
    await expect(service.listThreads('school-1', { id: 'user-1', role: 'STUDENT' })).rejects.toThrow('cannot access');
    expect(prisma.communicationThread.findMany).not.toHaveBeenCalled();
  });
});
