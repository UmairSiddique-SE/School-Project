import { ConflictException } from '@nestjs/common';
import { SchoolApprovalService } from './school-approval.service';

describe('SchoolApprovalService tenant ownership', () => {
  const prisma = {
    schoolRequest: { findUnique: jest.fn() },
    school: { findUnique: jest.fn() },
    user: { findFirst: jest.fn() },
    $transaction: jest.fn(),
  };
  let service: SchoolApprovalService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new SchoolApprovalService(prisma as any, {} as any);
    prisma.schoolRequest.findUnique.mockResolvedValue({
      id: 'request-1',
      status: 'PENDING',
      subdomain: 'green-valley',
      email: 'owner@example.com',
      schoolName: 'Green Valley School',
    });
    prisma.school.findUnique.mockResolvedValue({
      id: 'school-1',
      slug: 'green-valley',
      name: 'Green Valley School',
    });
    prisma.user.findFirst.mockResolvedValue(null);
  });

  it('does not let a pending request act on a school slug owned by another admin', async () => {
    await expect(service.review('request-1', 'REJECTED')).rejects.toBeInstanceOf(ConflictException);

    expect(prisma.user.findFirst).toHaveBeenCalledWith({
      where: {
        schoolId: 'school-1',
        email: 'owner@example.com',
        role: 'SCHOOL_ADMIN',
        deletedAt: null,
      },
      select: { id: true },
    });
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });
});
