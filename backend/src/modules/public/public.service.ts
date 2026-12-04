import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

const PUBLIC_FACILITIES = [
  { field: 'hasComputerLab', label: 'Computer laboratory' },
  { field: 'hasScienceLab', label: 'Science laboratory' },
  { field: 'hasLibrary', label: 'Library' },
  { field: 'hasPlayground', label: 'Playground' },
  { field: 'hasAuditorium', label: 'Auditorium' },
  { field: 'hasCanteen', label: 'Canteen' },
  { field: 'hasPrayerArea', label: 'Prayer area' },
  { field: 'hasParking', label: 'Parking' },
  { field: 'hasCctv', label: 'CCTV monitoring' },
  { field: 'hasSecurityGuard', label: 'Security personnel' },
  { field: 'hasFireSafety', label: 'Fire-safety systems' },
  { field: 'hasFirstAid', label: 'First-aid provision' },
] as const;

@Injectable()
export class PublicService {
  constructor(private readonly prisma: PrismaService) {}

  async getPlans() {
    const plans = await this.prisma.platformPlan.findMany({
      where: { planKey: 'PROFESSIONAL', isActive: true },
      orderBy: { price: 'asc' },
    });
    return plans.map((p) => ({
      ...p,
      features: p.features ? JSON.parse(p.features as string) : [],
    }));
  }

  /**
   * School-login discovery is DB-only.
   * Registered schools remain discoverable before approval so the school
   * admin can still reach the login page. Portal access is enforced by auth
   * and route guards until Super Admin approval.
   */
  async getSchools() {
    const schools = await this.prisma.school.findMany({
      where: { deletedAt: null },
      orderBy: { name: 'asc' },
      select: {
        id: true,
        name: true,
        slug: true,
        city: true,
        country: true,
        logoUrl: true,
        isActive: true,
      },
    });

    return schools.map((school) => ({
      ...school,
      loginAvailable: Boolean(school.slug),
      status: school.isActive ? 'ACTIVE' : 'PENDING_APPROVAL',
    }));
  }

  async checkSlugAvailability(slug: string) {
    const normalized = String(slug || '').trim().toLowerCase();
    if (!/^[a-z0-9-]{3,70}$/.test(normalized)) {
      return { available: false, valid: false, slug: normalized, message: 'Use 3–70 lowercase letters, numbers, or hyphens.' };
    }
    const existing = await this.prisma.school.findFirst({ where: { slug: normalized, deletedAt: null }, select: { id: true } });
    return existing
      ? { available: false, valid: true, slug: normalized, message: 'This school website address is already in use.' }
      : { available: true, valid: true, slug: normalized, message: 'This school website address is available.' };
  }

  async resolveBySlug(slug: string) {
    return this.resolveSchool(
      { slug },
      `School with slug "${slug}" not found`,
    );
  }

  async resolveByDomain(domain: string) {
    return this.resolveSchool(
      { domain },
      `No school found for domain "${domain}"`,
    );
  }

  /**
   * Return only school-approved public website data. In particular, do not
   * include staff/user records, subscription details, or internal school alerts
   * in an unauthenticated response. Relationship queries stay scoped to the
   * single school selected by slug or custom domain.
   */
  private async resolveSchool(
    lookup: { slug?: string; domain?: string },
    notFoundMessage: string,
  ) {
    const now = new Date();
    const school = await this.prisma.school.findFirst({
      where: { ...lookup, deletedAt: null },
      select: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        email: true,
        phone: true,
        address: true,
        city: true,
        country: true,
        website: true,
        heroImageUrl: true,
        headerImageUrl: true,
        mission: true,
        vision: true,
        principalName: true,
        principalMessage: true,
        themeColor: true,
        accentColor: true,
        websiteTagline: true,
        newsText: true,
        heroTitle: true,
        heroSubtitle: true,
        mapsUrl: true,
        galleryUrls: true,
        isActive: true,
        classes: {
          where: { deletedAt: null },
          select: {
            id: true,
            name: true,
            numeric: true,
            classSubjects: {
              where: { subject: { deletedAt: null } },
              select: { subject: { select: { name: true } } },
            },
          },
          orderBy: { numeric: 'asc' },
        },
        buildings: {
          where: { isActive: true },
          select: {
            hasComputerLab: true,
            hasScienceLab: true,
            hasLibrary: true,
            hasPlayground: true,
            hasAuditorium: true,
            hasCanteen: true,
            hasPrayerArea: true,
            hasParking: true,
            hasCctv: true,
            hasSecurityGuard: true,
            hasFireSafety: true,
            hasFirstAid: true,
          },
        },
        announcements: {
          where: {
            targetRoles: 'ALL',
            publishedAt: { lte: now },
            OR: [{ expiresAt: null }, { expiresAt: { gt: now } }],
          },
          orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
          take: 6,
          select: {
            id: true,
            title: true,
            content: true,
            publishedAt: true,
          },
        },
      },
    });

    if (!school) throw new NotFoundException(notFoundMessage);

    const { classes, buildings, announcements } = school;
    const facilities = [...new Set(
      buildings.flatMap((building) =>
        PUBLIC_FACILITIES
          .filter(({ field }) => building[field])
          .map(({ label }) => label),
      ),
    )];

    // Keep the wire response allow-listed as well as the Prisma select. This
    // prevents future query changes from accidentally publishing internal data.
    return {
      id: school.id,
      name: school.name,
      slug: school.slug,
      logoUrl: school.logoUrl,
      email: school.email,
      phone: school.phone,
      address: school.address,
      city: school.city,
      country: school.country,
      website: school.website,
      heroImageUrl: school.heroImageUrl,
      headerImageUrl: school.headerImageUrl,
      mission: school.mission,
      vision: school.vision,
      principalName: school.principalName,
      principalMessage: school.principalMessage,
      themeColor: school.themeColor,
      accentColor: school.accentColor,
      websiteTagline: school.websiteTagline,
      newsText: school.newsText,
      heroTitle: school.heroTitle,
      heroSubtitle: school.heroSubtitle,
      mapsUrl: school.mapsUrl,
      galleryUrls: school.galleryUrls,
      isActive: school.isActive,
      classes: classes.map(({ id, name, numeric, classSubjects }) => ({
        id,
        name,
        numeric,
        subjects: [...new Set(classSubjects.map(({ subject }) => subject.name).filter(Boolean))],
      })),
      facilities,
      announcements: announcements.map(({ id, title, content, publishedAt }) => ({ id, title, content, publishedAt })),
    };
  }

  async submitContact(data: { name: string; email: string; message: string; schoolName?: string }) {
    if (!data.name || !data.email || !data.message) {
      return { success: false, message: 'All fields are required.' };
    }
    return { success: true, message: 'Your message has been received. We will get back to you within 24 hours.' };
  }
}
