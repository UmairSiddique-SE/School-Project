import { PublicService } from './public.service';

describe('PublicService school discovery status', () => {
  it('does not label a newly registered school active before its subscription is approved', async () => {
    const prisma = {
      school: {
        findMany: jest.fn().mockResolvedValue([
          {
            id: 'school-pending',
            name: 'Pending School',
            slug: 'pending-school',
            city: 'Lahore',
            country: 'Pakistan',
            logoUrl: null,
            isActive: true,
            subscription: {
              status: 'PENDING',
              endDate: new Date('2027-01-05T00:00:00.000Z'),
            },
          },
          {
            id: 'school-active',
            name: 'Active School',
            slug: 'active-school',
            city: 'Lahore',
            country: 'Pakistan',
            logoUrl: null,
            isActive: true,
            subscription: {
              status: 'ACTIVE',
              endDate: new Date('2027-01-05T00:00:00.000Z'),
            },
          },
        ]),
      },
    };

    const service = new PublicService(prisma as any);
    const result = await service.getSchools();

    expect(result.map((school) => school.status)).toEqual([
      'PENDING_APPROVAL',
      'ACTIVE',
    ]);
    expect(prisma.school.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          subscription: { select: { status: true, endDate: true } },
        }),
      }),
    );
  });
});
