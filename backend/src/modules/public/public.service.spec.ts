import { NotFoundException } from '@nestjs/common';
import { PublicService } from './public.service';

describe('PublicService', () => {
  let service: PublicService;
  let prisma: {
    platformPlan: { findMany: jest.Mock };
    school: { findMany: jest.Mock; findFirst: jest.Mock };
  };

  const makeSchool = (overrides: Record<string, unknown> = {}) => ({
    id: 'school-id',
    name: 'Northfield School',
    slug: 'northfield',
    logoUrl: 'https://cdn.example.test/northfield-logo.png',
    email: 'office@northfield.example',
    phone: '+92 300 1112222',
    address: '12 Main Road',
    city: 'Lahore',
    country: 'Pakistan',
    website: null,
    heroImageUrl: 'https://cdn.example.test/northfield-campus.jpg',
    headerImageUrl: null,
    mission: 'A real school mission.',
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
    isActive: true,
    classes: [
      {
        id: 'class-one',
        name: 'Grade 1',
        numeric: 1,
        studentCount: 500,
        classSubjects: [
          { subject: { name: 'English', teacher: { email: 'private@example.test' } } },
          { subject: { name: 'Mathematics' } },
          { subject: { name: 'English' } },
        ],
      },
    ],
    buildings: [
      { hasComputerLab: true, hasScienceLab: false, hasLibrary: true, hasPlayground: false, hasAuditorium: false, hasCanteen: false, hasPrayerArea: false, hasParking: false, hasCctv: false, hasSecurityGuard: false, hasFireSafety: false, hasFirstAid: false },
      { hasComputerLab: true, hasScienceLab: true, hasLibrary: false, hasPlayground: false, hasAuditorium: false, hasCanteen: false, hasPrayerArea: false, hasParking: false, hasCctv: false, hasSecurityGuard: false, hasFireSafety: false, hasFirstAid: false },
    ],
    announcements: [
      { id: 'notice-one', title: 'Term starts', content: 'Classes begin on the published date.', publishedAt: new Date('2026-09-01T00:00:00.000Z'), targetRoles: 'ALL', internalFlag: 'private' },
    ],
    ...overrides,
  });

  beforeEach(() => {
    prisma = {
      platformPlan: { findMany: jest.fn() },
      school: { findMany: jest.fn(), findFirst: jest.fn() },
    };
    service = new PublicService(prisma as never);
  });

  it('returns only public school information and maps real academics and active facilities', async () => {
    prisma.school.findFirst.mockResolvedValue(makeSchool({
      // Deliberately include extra mock fields: the returned object must remain
      // allow-listed even if a future ORM query accidentally selects them.
      users: [{ name: 'Private administrator', email: 'private@example.test', phone: 'private' }],
      subscription: { plan: 'PRIVATE_PLAN', amount: 999 },
      alerts: [{ title: 'Internal account alert' }],
      adminContact: { email: 'private@example.test' },
    }));

    const result = await service.resolveBySlug('northfield');

    expect(prisma.school.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { slug: 'northfield', deletedAt: null },
    }));
    const query = prisma.school.findFirst.mock.calls[0][0];
    expect(query.select).not.toHaveProperty('users');
    expect(query.select).not.toHaveProperty('subscription');
    expect(query.select).not.toHaveProperty('alerts');
    expect(query.select.buildings.where).toEqual({ isActive: true });
    expect(query.select.announcements.where.targetRoles).toBe('ALL');
    expect(query.select.announcements.where.publishedAt).toHaveProperty('lte');

    expect(result.classes).toEqual([
      { id: 'class-one', name: 'Grade 1', numeric: 1, subjects: ['English', 'Mathematics'] },
    ]);
    expect(result.classes[0]).not.toHaveProperty('studentCount');
    expect(result.classes[0]).not.toHaveProperty('teacher');
    expect(result.facilities).toEqual(['Computer laboratory', 'Library', 'Science laboratory']);
    expect(result.announcements).toEqual([
      { id: 'notice-one', title: 'Term starts', content: 'Classes begin on the published date.', publishedAt: expect.any(Date) },
    ]);
    expect(result.announcements[0]).not.toHaveProperty('targetRoles');
    expect(result.announcements[0]).not.toHaveProperty('internalFlag');
    expect(result).not.toHaveProperty('users');
    expect(result).not.toHaveProperty('subscription');
    expect(result).not.toHaveProperty('alerts');
    expect(result).not.toHaveProperty('adminContact');
  });

  it('keeps responses and relation lookups isolated for different school slugs', async () => {
    prisma.school.findFirst
      .mockResolvedValueOnce(makeSchool({ id: 'north-id', name: 'Northfield School', slug: 'northfield' }))
      .mockResolvedValueOnce(makeSchool({
        id: 'south-id',
        name: 'Southfield School',
        slug: 'southfield',
        email: 'hello@southfield.example',
        classes: [],
        buildings: [],
        announcements: [],
      }));

    const north = await service.resolveBySlug('northfield');
    const south = await service.resolveBySlug('southfield');

    expect(prisma.school.findFirst.mock.calls.map(([args]) => args.where)).toEqual([
      { slug: 'northfield', deletedAt: null },
      { slug: 'southfield', deletedAt: null },
    ]);
    expect(north.name).toBe('Northfield School');
    expect(north.email).toBe('office@northfield.example');
    expect(south.name).toBe('Southfield School');
    expect(south.email).toBe('hello@southfield.example');
    expect(south.classes).toEqual([]);
    expect(south.facilities).toEqual([]);
    expect(south.announcements).toEqual([]);
  });

  it('uses the requested custom domain and omits private records there too', async () => {
    prisma.school.findFirst.mockResolvedValue(makeSchool({ domain: 'northfield.example' }));

    const result = await service.resolveByDomain('northfield.example');

    expect(prisma.school.findFirst).toHaveBeenCalledWith(expect.objectContaining({
      where: { domain: 'northfield.example', deletedAt: null },
    }));
    expect(result).not.toHaveProperty('subscription');
    expect(result).not.toHaveProperty('users');
  });

  it('returns not found for an unknown slug', async () => {
    prisma.school.findFirst.mockResolvedValue(null);

    await expect(service.resolveBySlug('missing-school')).rejects.toBeInstanceOf(NotFoundException);
  });
});
