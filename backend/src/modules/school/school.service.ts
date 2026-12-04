import {
  Injectable,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import * as bcrypt from 'bcryptjs';

const DAY_MS = 24 * 60 * 60 * 1000;
const FOREVER_DATE = new Date('9999-12-31T23:59:59.999Z');

@Injectable()
export class SchoolService {
  constructor(private readonly prisma: PrismaService) {}

  async syncExpiredSubscriptions() {
    const now = new Date();
    const expired = await this.prisma.subscription.findMany({
      where: { status: 'ACTIVE', endDate: { lte: now } },
      select: { schoolId: true },
    });
    if (!expired.length) return { count: 0 };

    const schoolIds = expired.map((s) => s.schoolId);
    await this.prisma.$transaction([
      this.prisma.subscription.updateMany({
        where: { schoolId: { in: schoolIds }, status: 'ACTIVE', endDate: { lte: now } },
        data: { status: 'EXPIRED' },
      }),
      this.prisma.school.updateMany({
        where: { id: { in: schoolIds }, deletedAt: null },
        data: { isActive: false },
      }),
    ]);
    return { count: schoolIds.length };
  }

  async findAll(query?: { search?: string; plan?: string; isActive?: string; page?: string; limit?: string }) {
    await this.syncExpiredSubscriptions();
    const page = query?.page ? parseInt(query.page, 10) : undefined;
    const limit = query?.limit ? parseInt(query.limit, 10) : undefined;
    const search = query?.search?.trim();
    const plan = query?.plan;
    const isActive = query?.isActive;
    const where: any = { deletedAt: null };
    if (search) where.OR = [{ name: { contains: search } }, { slug: { contains: search } }, { email: { contains: search } }];
    if (plan && plan !== 'ALL') where.subscription = { plan };
    if (isActive !== undefined && isActive !== 'ALL') where.isActive = isActive === 'true';

    if (page !== undefined && limit !== undefined) {
      const skip = (page - 1) * limit;
      const [total, data] = await Promise.all([
        this.prisma.school.count({ where }),
        this.prisma.school.findMany({
          where,
          include: {
            subscription: true,
            _count: {
              select: {
                users: { where: { deletedAt: null } },
                students: { where: { deletedAt: null } },
                teachers: { where: { deletedAt: null } },
              },
            },
          },
          orderBy: { createdAt: 'desc' },
          skip,
          take: limit,
        }),
      ]);
      return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } } as any;
    }
    return this.prisma.school.findMany({
      where,
      include: {
        subscription: true,
        _count: {
          select: {
            users: { where: { deletedAt: null } },
            students: { where: { deletedAt: null } },
            teachers: { where: { deletedAt: null } },
          },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    await this.syncExpiredSubscriptions();
    const school = await this.prisma.school.findUnique({
      where: { id },
      include: {
        subscription: true,
        users: { where: { role: 'SCHOOL_ADMIN', deletedAt: null }, select: { id: true, name: true, email: true, phone: true, isActive: true }, take: 1 },
        onboardingPayments: { orderBy: { createdAt: 'desc' }, take: 20 },
        alerts: { orderBy: { createdAt: 'desc' }, take: 20 },
        auditLogs: { orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, action: true, after: true, createdAt: true } },
        _count: {
          select: {
            users: { where: { deletedAt: null } },
            students: { where: { deletedAt: null } },
            teachers: { where: { deletedAt: null } },
            staff: { where: { deletedAt: null } },
            classes: { where: { deletedAt: null } },
          },
        },
      },
    });
    if (!school) throw new NotFoundException('School not found');
    return school;
  }

  async create(data: any, actor?: any) {
    if (!data.name || !data.slug) throw new ConflictException('School name and slug are required');
    const cleanSlug = data.slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, '-');
    const existing = await this.prisma.school.findFirst({ where: { OR: [{ slug: cleanSlug }, { name: data.name }] } });
    if (existing) throw new ConflictException('School with this name or slug already exists');

    try {
      return await this.prisma.$transaction(async (tx) => {
        const school = await tx.school.create({ data: {
          name: data.name, slug: cleanSlug, domain: data.domain || null, email: data.email || null,
          phone: data.phone || null, address: data.address || null, city: data.city || null,
          state: data.state || null, country: data.country || 'Pakistan', isActive: true,
        } });
        const planKey = data.plan || 'PROFESSIONAL';
        const plan = await tx.platformPlan.findUnique({ where: { planKey: planKey } });
        if (!plan || !plan.isActive) throw new ConflictException('Selected plan is unavailable');
        const endDate = this.calculateEndDate(new Date(), plan.period);
        await tx.subscription.create({ data: {
          schoolId: school.id, plan: plan.planKey, status: 'ACTIVE', endDate,
          amount: plan.price, currency: plan.currency,
        } });
        if (data.adminEmail && data.adminPassword) {
          await tx.user.create({ data: {
            name: data.adminName || 'School Admin', email: data.adminEmail.trim().toLowerCase(),
            passwordHash: await bcrypt.hash(data.adminPassword, 12), role: 'SCHOOL_ADMIN',
            phone: data.adminPhone || null, schoolId: school.id, emailVerified: true,
          } });
        }
        await this.log(tx, actor, 'SCHOOL_CREATED', school.id, school.id, `Created ${school.name} with ${plan.name} subscription`);
        return school;
      });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('A school with this slug or email already exists');
      if (error?.status) throw error;
      console.error('Error creating school:', error);
      throw new ConflictException('Failed to create school');
    }
  }

  async update(id: string, data: any, actor?: any) {
    await this.findOne(id);
    if (data.slug) {
      const cleanSlug = data.slug.toLowerCase().trim().replace(/[^a-z0-9-]/g, '-');
      const existing = await this.prisma.school.findFirst({ where: { slug: cleanSlug, id: { not: id } } });
      if (existing) throw new ConflictException('Another school with this slug already exists');
      data.slug = cleanSlug;
    }
    try {
      const updated = await this.prisma.school.update({ where: { id }, data: {
        name: data.name ?? undefined, slug: data.slug ?? undefined, email: data.email ?? undefined,
        phone: data.phone ?? undefined, address: data.address ?? undefined, city: data.city ?? undefined,
        state: data.state ?? undefined, country: data.country ?? undefined, website: data.website ?? undefined,
        logoUrl: data.logoUrl ?? undefined,
        heroImageUrl: data.heroImageUrl ?? undefined,
        headerImageUrl: data.headerImageUrl ?? undefined,
        mission: data.mission ?? undefined,
        vision: data.vision ?? undefined,
        principalName: data.principalName ?? undefined,
        principalMessage: data.principalMessage ?? undefined,
        themeColor: data.themeColor ?? undefined,
        accentColor: data.accentColor ?? undefined,
        websiteTagline: data.websiteTagline ?? undefined,
        newsText: data.newsText ?? undefined,
        heroTitle: data.heroTitle ?? undefined,
        heroSubtitle: data.heroSubtitle ?? undefined,
        mapsUrl: data.mapsUrl ?? undefined,
        galleryUrls: Array.isArray(data.galleryUrls) ? data.galleryUrls.filter((url: unknown) => typeof url === 'string').slice(0, 8) : undefined,
      } });
      await this.log(this.prisma, actor, 'SCHOOL_UPDATED', id, id, `Updated school profile for ${updated.name}`);
      return updated;
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('A school with this slug or email already exists');
      if (error?.status) throw error;
      console.error('Error updating school:', error);
      throw new ConflictException('Failed to update school');
    }
  }

  private sanitizeStr(val: unknown, maxLen = 2000): string {
    if (typeof val !== 'string') return '';
    return val.replace(/<[^>]*>?/gm, '').trim().slice(0, maxLen);
  }

  private sanitizeUrl(val: unknown): string {
    if (typeof val !== 'string') return '';
    const trimmed = val.trim();
    if (!trimmed) return '';
    if (/^(https?:\/\/|\/)/i.test(trimmed)) return trimmed.slice(0, 1000);
    return '';
  }

  private sanitizeColor(val: unknown, fallback: string): string {
    if (typeof val === 'string' && /^#[0-9a-f]{6}$/i.test(val.trim())) return val.trim();
    return fallback;
  }

  private sanitizeWebsiteConfig(raw: any) {
    const cfg = raw && typeof raw === 'object' ? raw : {};
    const vis = cfg.sectionVisibility && typeof cfg.sectionVisibility === 'object' ? cfg.sectionVisibility : {};
    return {
      primaryColor: this.sanitizeColor(cfg.primaryColor, '#0B1930'),
      secondaryColor: this.sanitizeColor(cfg.secondaryColor, '#1D4778'),
      accentColor: this.sanitizeColor(cfg.accentColor, '#C9A96E'),
      faviconUrl: this.sanitizeUrl(cfg.faviconUrl),
      typographyPreset: ['classic-serif', 'modern-sans', 'editorial'].includes(cfg.typographyPreset) ? cfg.typographyPreset : 'editorial',
      headerStyle: ['transparent', 'solid'].includes(cfg.headerStyle) ? cfg.headerStyle : 'transparent',
      sectionVisibility: {
        about: vis.about !== false,
        principal: vis.principal !== false,
        academics: vis.academics !== false,
        whyChoose: vis.whyChoose !== false,
        facilities: vis.facilities !== false,
        admissions: vis.admissions !== false,
        news: vis.news !== false,
        gallery: vis.gallery !== false,
        testimonials: vis.testimonials !== false,
        contact: vis.contact !== false,
      },
      heroFocalPoint: ['center', 'top', 'bottom'].includes(cfg.heroFocalPoint) ? cfg.heroFocalPoint : 'center',
      heroOverlayStrength: Math.min(90, Math.max(20, Number(cfg.heroOverlayStrength) || 65)),
      primaryCtaText: this.sanitizeStr(cfg.primaryCtaText, 60) || 'Discover Our School',
      primaryCtaLink: this.sanitizeStr(cfg.primaryCtaLink, 120) || '#about',
      secondaryCtaText: this.sanitizeStr(cfg.secondaryCtaText, 60) || 'Explore Academics',
      secondaryCtaLink: this.sanitizeStr(cfg.secondaryCtaLink, 120) || '#academics',
      aboutHeading: this.sanitizeStr(cfg.aboutHeading, 160),
      aboutSecondaryImage: this.sanitizeUrl(cfg.aboutSecondaryImage),
      aboutHighlights: Array.isArray(cfg.aboutHighlights)
        ? cfg.aboutHighlights.map((h: unknown) => this.sanitizeStr(h, 100)).filter(Boolean).slice(0, 6)
        : [],
      principalPortraitUrl: this.sanitizeUrl(cfg.principalPortraitUrl),
      principalDesignation: this.sanitizeStr(cfg.principalDesignation, 100) || 'Principal',
      academicPrograms: Array.isArray(cfg.academicPrograms)
        ? cfg.academicPrograms.slice(0, 12).map((p: any, i: number) => ({
            id: this.sanitizeStr(p?.id, 60) || `prog-${i + 1}`,
            title: this.sanitizeStr(p?.title, 120),
            description: this.sanitizeStr(p?.description, 400),
            imageUrl: this.sanitizeUrl(p?.imageUrl),
            link: this.sanitizeStr(p?.link, 120) || '#admissions',
            isPublished: p?.isPublished !== false,
          })).filter((p: any) => p.title)
        : [],
      facilities: Array.isArray(cfg.facilities)
        ? cfg.facilities.slice(0, 12).map((f: any, i: number) => ({
            id: this.sanitizeStr(f?.id, 60) || `fac-${i + 1}`,
            title: this.sanitizeStr(f?.title, 120),
            description: this.sanitizeStr(f?.description, 400),
            imageUrl: this.sanitizeUrl(f?.imageUrl),
            isPublished: f?.isPublished !== false,
          })).filter((f: any) => f.title)
        : [],
      admissionsHeading: this.sanitizeStr(cfg.admissionsHeading, 160),
      admissionsDescription: this.sanitizeStr(cfg.admissionsDescription, 600),
      admissionsProcess: Array.isArray(cfg.admissionsProcess)
        ? cfg.admissionsProcess.map((s: unknown) => this.sanitizeStr(s, 200)).filter(Boolean).slice(0, 6)
        : [],
      admissionsDocuments: Array.isArray(cfg.admissionsDocuments)
        ? cfg.admissionsDocuments.map((d: unknown) => this.sanitizeStr(d, 150)).filter(Boolean).slice(0, 8)
        : [],
      galleryItems: Array.isArray(cfg.galleryItems)
        ? cfg.galleryItems.slice(0, 16).map((g: any) => ({
            url: this.sanitizeUrl(g?.url),
            caption: this.sanitizeStr(g?.caption, 140),
            category: this.sanitizeStr(g?.category, 60) || 'Campus',
            visible: g?.visible !== false,
          })).filter((g: any) => g.url)
        : [],
      testimonials: Array.isArray(cfg.testimonials)
        ? cfg.testimonials.slice(0, 10).map((t: any) => ({
            quote: this.sanitizeStr(t?.quote, 500),
            author: this.sanitizeStr(t?.author, 100),
            designation: this.sanitizeStr(t?.designation, 100),
            approved: Boolean(t?.approved),
          })).filter((t: any) => t.quote && t.author)
        : [],
      whatsappNumber: this.sanitizeStr(cfg.whatsappNumber, 30),
      facebookUrl: this.sanitizeUrl(cfg.facebookUrl),
      instagramUrl: this.sanitizeUrl(cfg.instagramUrl),
      youtubeUrl: this.sanitizeUrl(cfg.youtubeUrl),
      linkedinUrl: this.sanitizeUrl(cfg.linkedinUrl),
      seoTitle: this.sanitizeStr(cfg.seoTitle, 120),
      seoDescription: this.sanitizeStr(cfg.seoDescription, 260),
      seoOgImage: this.sanitizeUrl(cfg.seoOgImage),
      updatedAt: new Date().toISOString(),
    };
  }

  async getWebsitePreview(schoolId: string) {
    const school = await this.prisma.school.findFirst({
      where: { id: schoolId, deletedAt: null },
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
        websiteDraft: true,
        isActive: true,
        classes: { where: { deletedAt: null }, select: { id: true, name: true, numeric: true }, orderBy: { numeric: 'asc' }, take: 12 },
        buildings: { select: { id: true, name: true, buildingType: true, hasComputerLab: true, hasScienceLab: true, hasLibrary: true, hasPlayground: true }, take: 8 },
        announcements: { where: { OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }] }, orderBy: [{ isPinned: 'desc' }, { publishedAt: 'desc' }], take: 4, select: { id: true, title: true, content: true, publishedAt: true, isPinned: true } },
        events: { where: { isPublic: true }, orderBy: { startDate: 'desc' }, take: 4, select: { id: true, title: true, description: true, startDate: true, endDate: true, location: true } },
      },
    });
    if (!school) throw new NotFoundException('School not found');
    const draftOverlay = (school.websiteDraft as any) || {};
    return {
      ...school,
      ...((draftOverlay.core && typeof draftOverlay.core === 'object') ? draftOverlay.core : {}),
      websiteConfig: draftOverlay.config || school.websiteConfig || null,
      isPreview: true,
    };
  }

  async updateWebsiteCms(
    schoolId: string,
    dto: { mode?: 'draft' | 'publish'; core?: any; config?: any },
    actor?: any,
  ) {
    const mode = dto?.mode === 'draft' ? 'draft' : 'publish';
    const cleanConfig = this.sanitizeWebsiteConfig(dto?.config);
    const core = dto?.core && typeof dto.core === 'object' ? dto.core : {};
    const cleanCore: any = {
      name: core.name !== undefined ? this.sanitizeStr(core.name, 140) : undefined,
      phone: core.phone !== undefined ? this.sanitizeStr(core.phone, 40) : undefined,
      email: core.email !== undefined ? this.sanitizeStr(core.email, 120) : undefined,
      address: core.address !== undefined ? this.sanitizeStr(core.address, 250) : undefined,
      city: core.city !== undefined ? this.sanitizeStr(core.city, 80) : undefined,
      website: core.website !== undefined ? this.sanitizeUrl(core.website) : undefined,
      logoUrl: core.logoUrl !== undefined ? this.sanitizeUrl(core.logoUrl) : undefined,
      heroImageUrl: core.heroImageUrl !== undefined ? this.sanitizeUrl(core.heroImageUrl) : undefined,
      headerImageUrl: core.headerImageUrl !== undefined ? this.sanitizeUrl(core.headerImageUrl) : undefined,
      themeColor: this.sanitizeColor(cleanConfig.secondaryColor, '#174B83'),
      accentColor: this.sanitizeColor(cleanConfig.accentColor, '#C9A96E'),
      websiteTagline: core.websiteTagline !== undefined ? this.sanitizeStr(core.websiteTagline, 180) : undefined,
      newsText: core.newsText !== undefined ? this.sanitizeStr(core.newsText, 240) : undefined,
      heroTitle: core.heroTitle !== undefined ? this.sanitizeStr(core.heroTitle, 180) : undefined,
      heroSubtitle: core.heroSubtitle !== undefined ? this.sanitizeStr(core.heroSubtitle, 400) : undefined,
      mapsUrl: core.mapsUrl !== undefined ? this.sanitizeUrl(core.mapsUrl) : undefined,
      mission: core.mission !== undefined ? this.sanitizeStr(core.mission, 1500) : undefined,
      vision: core.vision !== undefined ? this.sanitizeStr(core.vision, 1500) : undefined,
      principalName: core.principalName !== undefined ? this.sanitizeStr(core.principalName, 120) : undefined,
      principalMessage: core.principalMessage !== undefined ? this.sanitizeStr(core.principalMessage, 2000) : undefined,
      galleryUrls: Array.isArray(core.galleryUrls)
        ? core.galleryUrls.map((u: unknown) => this.sanitizeUrl(u)).filter(Boolean).slice(0, 12)
        : undefined,
    };

    const draftPayload = { core: cleanCore, config: cleanConfig, savedAt: new Date().toISOString() };

    if (mode === 'draft') {
      const updated = await this.prisma.school.update({
        where: { id: schoolId },
        data: { websiteDraft: draftPayload as any },
        select: { id: true, websiteDraft: true, websiteConfig: true },
      });
      await this.log(this.prisma, actor, 'WEBSITE_DRAFT_SAVED', schoolId, schoolId, 'Saved school website draft');
      return { mode: 'draft', savedAt: draftPayload.savedAt, websiteDraft: updated.websiteDraft };
    }

    const updated = await this.prisma.school.update({
      where: { id: schoolId },
      data: {
        ...cleanCore,
        websiteConfig: cleanConfig as any,
        websiteDraft: draftPayload as any,
      },
    });
    await this.log(this.prisma, actor, 'WEBSITE_PUBLISHED', schoolId, schoolId, `Published website updates for ${updated.name}`);
    return { mode: 'publish', publishedAt: cleanConfig.updatedAt, school: updated };
  }

  async suspend(id: string, actor?: any, payload?: any) {
    const data = typeof payload === 'string' ? { reason: payload } : (payload || {});
    const reason = (data.reason || data.message || 'School portal placed offline by Super Admin').trim();
    const title = (data.title || '⚠️ School Portal Offline').trim();
    const type = (data.type || 'SUSPENSION').toUpperCase();
    const actionType = data.actionType || (type === 'PAYMENT' ? 'RENEW_PAYMENT' : 'ACKNOWLEDGE');
    const actionUrl = data.actionUrl || (type === 'PAYMENT' ? '/subscription' : '');
    const expiresAt = data.estimatedReturn ? new Date(data.estimatedReturn) : null;

    const school = await this.findOne(id);
    const updated = await this.prisma.school.update({ where: { id }, data: { isActive: false } });

    // Mark previous active suspension/offline alerts for this school as inactive
    await (this.prisma as any).schoolAlert.updateMany({
      where: { schoolId: id, isActive: true },
      data: { isActive: false, isDismissed: true },
    }).catch(() => {});

    // Create a new active critical alert representing the offline reason & theme
    await (this.prisma as any).schoolAlert.create({
      data: {
        schoolId: id,
        type,
        title,
        message: reason,
        priority: 'CRITICAL',
        actionType,
        actionUrl,
        expiresAt,
        isActive: true,
        createdBy: actor?.name || actor?.email || 'Super Admin',
      },
    }).catch((err: any) => console.error('Error creating school offline alert:', err));

    await this.log(this.prisma, actor, 'SCHOOL_SUSPENDED', id, id, `Suspended ${school.name} [${type}]. Reason: ${reason}`);
    return updated;
  }

  async activate(id: string, actor?: any, reason?: string) {
    const school = await this.findOne(id);
    const sub = school.subscription;
    if (!sub) throw new NotFoundException('Subscription not found');
    if (sub.status !== 'ACTIVE' || sub.endDate < new Date()) {
      throw new ConflictException('Cannot activate this school until its subscription is active and unexpired');
    }
    const updated = await this.prisma.school.update({ where: { id }, data: { isActive: true } });

    // Clear active offline/suspension alerts
    await (this.prisma as any).schoolAlert.updateMany({
      where: { schoolId: id, isActive: true },
      data: { isActive: false, isDismissed: true },
    }).catch(() => {});

    await this.log(this.prisma, actor, 'SCHOOL_ACTIVATED', id, id, `Activated ${school.name}${reason?.trim() ? `. Reason: ${reason.trim()}` : ''}`);
    return updated;
  }

  async archive(id: string, actor?: any, reason?: string) {
    if (!reason?.trim()) throw new ConflictException('An archive reason is required');
    const school = await this.findOne(id);
    const updated = await this.prisma.school.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
    await this.log(this.prisma, actor, 'SCHOOL_ARCHIVED', id, id, `Archived ${school.name}. Reason: ${reason.trim()}`);
    return updated;
  }

  async extendExpiry(id: string, days: number, actor?: any) {
    await this.syncExpiredSubscriptions();
    const school = await this.prisma.school.findUnique({ where: { id }, select: { id: true, name: true } });
    if (!school) throw new NotFoundException('School not found');
    const sub = await this.prisma.subscription.findUnique({ where: { schoolId: id } });
    if (!sub) throw new NotFoundException('Subscription not found');
    if (!Number.isInteger(days) || days < 1 || days > 3660) throw new ConflictException('Extension must be between 1 and 3660 days');
    if (sub.endDate >= FOREVER_DATE) return sub;
    const now = new Date();
    const base = sub.endDate > now ? sub.endDate : now;
    const newEnd = new Date(base.getTime() + days * DAY_MS);
    const updated = await this.prisma.$transaction(async (tx) => {
      const next = await tx.subscription.update({ where: { schoolId: id }, data: { endDate: newEnd, status: 'ACTIVE' } });
      await tx.school.update({ where: { id }, data: { isActive: true } });
      return next;
    });
    await this.log(this.prisma, actor, 'SUBSCRIPTION_EXTENDED', id, id, `Extended subscription by ${days} days until ${newEnd.toISOString()}`);
    return updated;
  }

  async changePlan(id: string, plan: string, _amount?: number, actor?: any) {
    const school = await this.findOne(id);
    const platformPlan = await this.prisma.platformPlan.findUnique({ where: { planKey: plan } });
    if (!platformPlan || !platformPlan.isActive) throw new ConflictException('Selected plan is unavailable');
    const now = new Date();
    const endDate = this.calculateEndDate(now, platformPlan.period);
    const updated = await this.prisma.subscription.update({ where: { schoolId: id }, data: {
      plan: platformPlan.planKey, amount: platformPlan.price, currency: platformPlan.currency,
      status: 'ACTIVE', startDate: now, endDate,
    } });
    if (!school.isActive) await this.prisma.school.update({ where: { id }, data: { isActive: true } });
    await this.log(this.prisma, actor, 'SUBSCRIPTION_PLAN_CHANGED', id, id, `Changed ${school.name} to ${platformPlan.name} at ${platformPlan.currency} ${platformPlan.price}`);
    return updated;
  }

  async expire(id: string, actor?: any) {
    const school = await this.findOne(id);
    const updated = await this.prisma.$transaction(async (tx) => {
      await tx.school.update({ where: { id }, data: { isActive: false } });
      return tx.subscription.update({ where: { schoolId: id }, data: { status: 'EXPIRED', endDate: new Date() } });
    });
    await this.log(this.prisma, actor, 'SUBSCRIPTION_EXPIRED', id, id, `Expired ${school.name} subscription`);
    return updated;
  }

  async remove(id: string, actor?: any, reason?: string) { return this.archive(id, actor, reason); }

  private calculateEndDate(start: Date, period: string): Date {
    const normalized = (period || '').trim().toLowerCase();
    if (normalized === 'forever') return new Date(FOREVER_DATE);
    const monthMatch = normalized.match(/(\d+)\s*month/);
    if (monthMatch) { const end = new Date(start); end.setMonth(end.getMonth() + Number(monthMatch[1])); return end; }
    if (normalized === 'per month' || normalized === 'monthly' || normalized === 'month') { const end = new Date(start); end.setMonth(end.getMonth() + 1); return end; }
    const dayMatch = normalized.match(/(\d+)\s*day/);
    if (dayMatch) return new Date(start.getTime() + Number(dayMatch[1]) * DAY_MS);
    if (normalized.includes('year')) { const end = new Date(start); end.setFullYear(end.getFullYear() + Number(normalized.match(/\d+/)?.[0] || 1)); return end; }
    if (normalized === 'free trial' || normalized === 'trial') return new Date(start.getTime() + 3 * DAY_MS);
    throw new ConflictException('Unsupported subscription period');
  }

  private async log(db: any, actor: any, action: string, entityId: string, schoolId: string, after: string) {
    if (!actor?.id) return;
    await db.auditLog.create({ data: { action, entity: 'School', entityId, schoolId, userId: actor.id, after } });
  }

  async getSuperAdminAnalytics() {
    await this.syncExpiredSubscriptions();
    const now = new Date();
    const thirtyDaysLater = new Date(now.getTime() + 30 * DAY_MS);
    const [totalSchools, activeSchools, totalStudents, totalTeachers, allSubs, approvedPayments, pendingPayments] = await Promise.all([
      this.prisma.school.count({ where: { deletedAt: null } }),
      this.prisma.school.count({ where: { deletedAt: null, isActive: true } }),
      this.prisma.student.count({ where: { deletedAt: null } }),
      this.prisma.teacher.count({ where: { deletedAt: null } }),
      this.prisma.subscription.findMany({ select: { plan: true, status: true, endDate: true } }),
      this.prisma.onboardingPayment.aggregate({ where: { status: 'APPROVED' }, _sum: { amount: true } }),
      this.prisma.onboardingPayment.count({ where: { status: 'PENDING' } }),
    ]);
    const activeSubscriptions = allSubs.filter((s) => s.status === 'ACTIVE' && s.endDate > now).length;
    const trialSchools = allSubs.filter((s) => s.plan === 'FREE_TRIAL' && s.status === 'ACTIVE' && s.endDate > now).length;
    const expiringPlans = allSubs.filter((s) => s.endDate <= thirtyDaysLater && s.endDate >= now && s.status === 'ACTIVE').length;
    const totalRevenue = approvedPayments._sum.amount ?? 0;
    return { totalSchools, activeSchools, inactiveSchools: totalSchools - activeSchools, trialSchools, expiringPlans, totalStudents, totalTeachers, activeSubscriptions, totalRevenue, pendingPayments };
  }
}
