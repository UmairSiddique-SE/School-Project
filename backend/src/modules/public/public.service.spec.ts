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
          {
            id: 'school-expired',
            name: 'Expired School',
            slug: 'expired-school',
            city: 'Lahore',
            country: 'Pakistan',
            logoUrl: null,
            isActive: true,
            subscription: {
              status: 'ACTIVE',
              endDate: new Date('2026-01-01T00:00:00.000Z'),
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
      'INACTIVE',
    ]);
    expect(result.every((school) => !Object.prototype.hasOwnProperty.call(school, 'subscription'))).toBe(true);
    expect(result[1]).toMatchObject({ id: 'school-active', loginAvailable: true });
    expect(result[2]).toMatchObject({ id: 'school-expired', loginAvailable: true, status: 'INACTIVE' });
    expect(prisma.school.findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        select: expect.objectContaining({
          subscription: { select: { status: true, endDate: true } },
        }),
      }),
    );
  });
});


describe('PublicService public school tenant responses', () => {
  const approvedSchool = (overrides: Record<string, unknown> = {}) => ({
    id: 'school-1',
    name: 'Example School',
    slug: 'example-school',
    logoUrl: 'https://cdn.example.test/logo.png',
    email: 'office@example.test',
    phone: '+92 300 1234567',
    address: 'Main Road',
    city: 'Lahore',
    country: 'Pakistan',
    website: null,
    heroImageUrl: null,
    headerImageUrl: null,
    mission: null,
    vision: null,
    principalName: null,
    principalMessage: null,
    themeColor: '#174d43',
    accentColor: '#d5b86d',
    websiteTagline: null,
    newsText: null,
    heroTitle: null,
    heroSubtitle: null,
    mapsUrl: null,
    galleryUrls: [],
    websiteConfig: { primaryColor: '#174d43' },
    isActive: true,
    subscription: { status: 'ACTIVE', endDate: new Date(Date.now() + 86_400_000) },
    classes: [{ id: 'class-1', name: 'Grade 1', numeric: 1 }],
    buildings: [{ id: 'building-1', name: 'Main Campus', buildingType: 'OWNED', hasLibrary: true }],
    announcements: [{ id: 'notice-1', title: 'Welcome', content: 'Welcome back', publishedAt: new Date(), isPinned: false }],
    events: [{ id: 'event-1', title: 'Sports Day', description: null, startDate: new Date(), endDate: null, location: null }],
    users: [{ id: 'admin-private', email: 'admin-private@example.test', phone: 'private' }],
    alerts: [{ id: 'alert-private', title: 'Payment overdue' }],
    websiteDraft: { privateDraft: true },
    ...overrides,
  });

  it('returns only explicitly allow-listed public website fields for a school slug', async () => {
    const school = approvedSchool();
    const prisma = { school: { findFirst: jest.fn().mockResolvedValue(school) } };
    const service = new PublicService(prisma as any);

    const result = await service.resolveBySlug('example-school');

    expect(prisma.school.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: {
        OR: [
          { slug: 'example-school' },
          { domain: 'example-school.schoolos.click' },
        ],
        deletedAt: null,
        isActive: true,
      },
    }));
    const query = prisma.school.findFirst.mock.calls[0][0];
    expect(query.select).toHaveProperty('subscription');
    expect(query.select).not.toHaveProperty('users');
    expect(query.select).not.toHaveProperty('alerts');
    expect(query.select).not.toHaveProperty('websiteDraft');
    expect(query.select.buildings.where).toEqual({ isActive: true });
    expect(query.select.announcements.where).toMatchObject({
      targetRoles: 'ALL',
      publishedAt: { lte: expect.any(Date) },
    });

    expect(result).toMatchObject({
      id: 'school-1',
      name: 'Example School',
      email: 'office@example.test',
      classes: school.classes,
      buildings: school.buildings,
      announcements: school.announcements,
      events: school.events,
    });
    for (const privateKey of ['subscription', 'users', 'alerts', 'websiteDraft', 'adminContact', 'offlineNotice']) {
      expect(result).not.toHaveProperty(privateKey);
    }
  });

  it('does not publish a school whose subscription is pending or expired', async () => {
    for (const subscription of [
      { status: 'PENDING', endDate: new Date(Date.now() + 86_400_000) },
      { status: 'ACTIVE', endDate: new Date(Date.now() - 1_000) },
      null,
    ]) {
      const prisma = {
        school: { findFirst: jest.fn().mockResolvedValue(approvedSchool({ subscription })) },
      };
      const service = new PublicService(prisma as any);
      await expect(service.resolveBySlug('example-school')).rejects.toThrow(
        'School website is not publicly available',
      );
    }
  });

  it('applies the same safe response contract to custom-domain resolution', async () => {
    const prisma = { school: { findFirst: jest.fn().mockResolvedValue(approvedSchool()) } };
    const service = new PublicService(prisma as any);

    const result = await service.resolveByDomain('academy.schoolos.click');

    expect(prisma.school.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { domain: 'academy.schoolos.click', deletedAt: null, isActive: true },
    }));
    expect(result).not.toHaveProperty('subscription');
    expect(result).not.toHaveProperty('users');
    expect(result).not.toHaveProperty('alerts');
    expect(result).not.toHaveProperty('websiteDraft');
  });
});
