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

  it('prevents a parent from opening a thread as another parent account', async () => {
    await expect(service.createThread('school-1', {
      id: 'parent-user-1', email: 'parent@example.com', role: 'PARENT',
    }, {
      studentId: 'student-1',
      parentUserId: 'parent-user-2',
      teacherUserId: 'teacher-user-1',
      subject: 'Attendance',
    })).rejects.toBeInstanceOf(ForbiddenException);
    expect(prisma.student.findFirst).not.toHaveBeenCalled();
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
