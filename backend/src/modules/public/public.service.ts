import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class PublicService {
  constructor(private readonly prisma: PrismaService) {}

  async getPlans() {
    const plans = await this.prisma.platformPlan.findMany({
      where: { planKey: { in: ['FREE_TRIAL', 'PROFESSIONAL', 'PREMIUM'] }, isActive: true },
      orderBy: [{ price: 'asc' }, { name: 'asc' }],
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
        subscription: { select: { status: true, endDate: true } },
      },
    });

    const now = new Date();
    return schools.map((school) => {
      const subscription = school.subscription;
      const subscriptionActive =
        school.isActive &&
        subscription?.status === 'ACTIVE' &&
        Boolean(subscription.endDate) &&
        subscription.endDate > now;

      return {
        id: school.id,
        name: school.name,
        slug: school.slug,
        city: school.city,
        country: school.country,
        logoUrl: school.logoUrl,
        isActive: school.isActive,
        loginAvailable: Boolean(school.slug),
        status: subscriptionActive
          ? 'ACTIVE'
          : subscription?.status === 'PENDING'
            ? 'PENDING_APPROVAL'
            : 'INACTIVE',
      };
    });
  }

  async checkSlugAvailability(slug: string) {
    const normalized = String(slug || '').trim().toLowerCase();
    if (!/^[a-z0-9-]{3,70}$/.test(normalized)) {
      return { available: false, valid: false, slug: normalized, message: 'Use 3–70 lowercase letters, numbers, or hyphens.' };
    }
    const [existingSchool, existingPending] = await Promise.all([
      this.prisma.school.findUnique({
        where: { slug: normalized },
        select: { id: true },
      }),
      this.prisma.pendingSchoolRegistration.findUnique({
        where: { schoolSlug: normalized },
        select: { id: true },
      }),
    ]);
    const isReserved = Boolean(existingSchool || existingPending);
    return isReserved
      ? { available: false, valid: true, slug: normalized, message: 'This school portal address is already reserved.' }
      : { available: true, valid: true, slug: normalized, message: 'This school portal address is available.' };
  }

  private toPublicSchool(school: any) {
    const subscription = school.subscription;
    if (
      !school.isActive ||
      subscription?.status !== 'ACTIVE' ||
      !subscription.endDate ||
      new Date(subscription.endDate).getTime() <= Date.now()
    ) {
      throw new NotFoundException('School website is not publicly available');
    }

    // Explicit allow-list: never spread a Prisma School record into a public response.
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
      websiteConfig: school.websiteConfig,
      isActive: school.isActive,
      classes: school.classes,
      buildings: school.buildings,
      announcements: school.announcements,
      events: school.events,
    };
  }

  async resolveBySlug(slug: string) {
    const school = await this.prisma.school.findFirst({
      where: {
        OR: [
          { slug },
          { domain: `${slug}.${(process.env.ROOT_DOMAIN || 'schoolos.click').trim().toLowerCase().replace(/^\.+|\.+$/g, '')}` },
        ],
        deletedAt: null,
        isActive: true,
      },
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
        websiteConfig: true,
        isActive: true,
        subscription: { select: { status: true, endDate: true } },
        classes: {
          where: { deletedAt: null },
          select: { id: true, name: true, numeric: true },
          orderBy: { numeric: 'asc' },
          take: 12,
        },
        buildings: {
          where: { isActive: true },
          select: { id: true, name: true, buildingType: true, hasComputerLab: true, hasScienceLab: true, hasLibrary: true, hasPlayground: true },
          take: 8,
        },
        announcements: {
          where: {
            targetRoles: 'ALL',
            publishedAt: { lte: new Date() },
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
          take: 4,
          select: { id: true, title: true, content: true, publishedAt: true, isPinned: true },
        },
        events: {
          where: { isPublic: true },
          orderBy: { startDate: 'desc' },
          take: 4,
          select: { id: true, title: true, description: true, startDate: true, endDate: true, location: true },
        },
      },
    });
    if (!school) throw new NotFoundException(`School with slug "${slug}" not found`);
    return this.toPublicSchool(school);
  }

  async resolveByDomain(domain: string) {
    const school = await this.prisma.school.findFirst({
      where: { domain, deletedAt: null, isActive: true },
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
        websiteConfig: true,
        isActive: true,
        subscription: { select: { status: true, endDate: true } },
        classes: {
          where: { deletedAt: null },
          select: { id: true, name: true, numeric: true },
          orderBy: { numeric: 'asc' },
          take: 12,
        },
        buildings: {
          where: { isActive: true },
          select: { id: true, name: true, buildingType: true, hasComputerLab: true, hasScienceLab: true, hasLibrary: true, hasPlayground: true },
          take: 8,
        },
        announcements: {
          where: {
            targetRoles: 'ALL',
            publishedAt: { lte: new Date() },
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
          orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }],
          take: 4,
          select: { id: true, title: true, content: true, publishedAt: true, isPinned: true },
        },
        events: {
          where: { isPublic: true },
          orderBy: { startDate: 'desc' },
          take: 4,
          select: { id: true, title: true, description: true, startDate: true, endDate: true, location: true },
        },
      },
    });
    if (!school) throw new NotFoundException(`No school found for domain "${domain}"`);
    return this.toPublicSchool(school);
  }

  async submitContact(data: { name: string; email: string; message: string; schoolName?: string }) {
    if (!data.name || !data.email || !data.message) {
      return { success: false, message: 'All fields are required.' };
    }
    return { success: true, message: 'Your message has been received. We will get back to you within 24 hours.' };
  }

  async submitSchoolInquiry(
    slug: string,
    data: {
      parentName: string;
      studentName?: string;
      phone: string;
      email?: string;
      grade?: string;
      message?: string;
      type?: 'ADMISSION' | 'CONTACT';
    },
  ) {
    const parentName = String(data.parentName || '').trim();
    const phone = String(data.phone || '').trim();
    if (!parentName || !phone) {
      return { success: false, message: 'Name and phone number are required.' };
    }

    const school = await this.prisma.school.findFirst({
      where: { slug, deletedAt: null, isActive: true },
      select: { id: true, name: true },
    });
    if (!school) throw new NotFoundException(`School "${slug}" not found`);

    const recipients = await this.prisma.user.findMany({
      where: {
        schoolId: school.id,
        deletedAt: null,
        isActive: true,
        role: { in: ['SCHOOL_ADMIN', 'RECEPTIONIST'] },
      },
      select: { id: true },
      take: 5,
    });

    const isAdmission = data.type !== 'CONTACT';
    const title = isAdmission
      ? `New Admission Inquiry: ${data.studentName || parentName}`
      : `Website Contact Inquiry: ${parentName}`;

    const details = [
      `Parent/Sender: ${parentName}`,
      data.studentName ? `Student: ${data.studentName}` : null,
      `Phone: ${phone}`,
      data.email ? `Email: ${data.email}` : null,
      data.grade ? `Class: ${data.grade}` : null,
      data.message ? `Message: ${data.message}` : null,
    ]
      .filter(Boolean)
      .join(' | ');

    if (recipients.length > 0) {
      await this.prisma.notification.createMany({
        data: recipients.map((u) => ({
          schoolId: school.id,
          userId: u.id,
          type: isAdmission ? 'ADMISSION_INQUIRY' : 'WEBSITE_CONTACT',
          title,
          message: details,
          link: '/students',
        })),
      });
    }

    return {
      success: true,
      message: isAdmission
        ? 'Your admission inquiry has been submitted to the school office.'
        : 'Your message has been sent to the school administration.',
    };
  }
}
