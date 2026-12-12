import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { MailService } from '../mail/mail.service';
import { OverviewDto } from './dto/overview.dto';

function startOfMonth(d: Date): Date { return new Date(d.getFullYear(), d.getMonth(), 1); }
function startOfDay(d: Date): Date { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }
function addDays(d: Date, days: number): Date { return new Date(d.getTime() + days * 86400000); }

const DEFAULT_PLANS = [
  { planKey: 'FREE_TRIAL', name: 'Free', price: 0, currency: 'PKR', period: '1 day', maxStudents: 20, maxTeachers: 3, storageMb: 1024, supportTier: 'Community', features: JSON.stringify(['Up to 20 students', 'Basic dashboard', 'Basic attendance', 'One-day free trial']) },
  { planKey: 'PROFESSIONAL', name: 'Professional', price: 3000, currency: 'PKR', period: 'per month', maxStudents: 500, maxTeachers: 50, storageMb: 10240, supportTier: 'Email + Chat', features: JSON.stringify(['Up to 500 students', 'Up to 50 teachers and staff', 'Complete school management', 'Attendance, exams and results', 'Fee management and reports', 'School website and subdomain', 'Email + Chat support']) },
  { planKey: 'PREMIUM', name: 'Premium', price: 5000, currency: 'PKR', period: 'per month', maxStudents: 999999, maxTeachers: 999999, storageMb: 51200, supportTier: 'Priority', features: JSON.stringify(['Unlimited students and staff', 'Everything in Professional', 'Advanced reports and insights', 'Priority support', 'Expanded storage', 'Premium onboarding assistance']) },
];

const DEFAULT_TEMPLATES = [
  { name: 'Welcome Email', subject: 'Welcome to SchoolOS!', category: 'Onboarding', body: 'Dear {schoolName},\n\nWelcome to SchoolOS ERP! Your account has been successfully created.', variables: JSON.stringify(['{schoolName}', '{slug}', '{adminEmail}', '{tempPassword}']) },
  { name: 'Plan Expiry Reminder', subject: 'Your plan expires in {days} days', category: 'Billing', body: 'Dear {schoolName},\n\nYour {plan} plan will expire on {expiryDate}.', variables: JSON.stringify(['{schoolName}', '{plan}', '{expiryDate}', '{days}']) },
  { name: 'Payment Confirmation', subject: 'Payment received — Thank you!', category: 'Billing', body: 'Dear {schoolName},\n\nWe have received your payment of {amount} for the {plan} plan.', variables: JSON.stringify(['{schoolName}', '{amount}', '{plan}', '{receiptNo}', '{expiryDate}']) },
  { name: 'Account Suspended', subject: 'Your SchoolOS account has been suspended', category: 'Account', body: 'Dear {schoolName},\n\nYour SchoolOS account has been suspended due to {reason}.', variables: JSON.stringify(['{schoolName}', '{reason}']) },
  { name: 'Password Reset', subject: 'Reset your SchoolOS password', category: 'Security', body: 'Dear {name},\n\nUse this link to reset your password: {resetLink}', variables: JSON.stringify(['{name}', '{resetLink}']) },
];

const DEFAULT_SETTINGS = [
  { key: 'platform.registrations', value: 'true', type: 'toggle', label: 'Allow New Registrations', description: 'Allow new schools to register on the platform.', category: 'platform' },
  { key: 'platform.maintenance', value: 'false', type: 'toggle', label: 'Maintenance Mode', description: 'Put the platform in maintenance mode.', category: 'platform' },
  { key: 'platform.name', value: 'SchoolOS ERP', type: 'text', label: 'Platform Name', description: 'Platform display name.', category: 'platform' },
  { key: 'platform.supportEmail', value: 'support@schoolos.click', type: 'text', label: 'Support Email', description: 'Support email address.', category: 'platform' },
  { key: 'platform.whatsappNumber', value: '', type: 'text', label: 'Super Admin WhatsApp', description: 'WhatsApp number (e.g. 923001234567) for new school registration & approval alerts.', category: 'platform' },
  { key: 'notifications.whatsappEnabled', value: 'false', type: 'toggle', label: 'Enable WhatsApp Alerts', description: 'Turn on WhatsApp notifications after WhatsApp Business Cloud API credentials are configured on the backend.', category: 'notifications' },
  { key: 'notifications.whatsappNumber', value: '', type: 'text', label: 'Alert WhatsApp Number', description: 'Your WhatsApp number with country code, e.g. 923001234567. This is the destination for platform alerts.', category: 'notifications' },
  { key: 'payment.jazzcashQrUrl', value: '', type: 'text', label: 'JazzCash QR image URL', description: 'Public HTTPS image URL for the JazzCash payment QR code.', category: 'payment' },
  { key: 'payment.jazzcashAccountName', value: '', type: 'text', label: 'JazzCash account name', description: 'Name displayed with the JazzCash QR.', category: 'payment' },
  { key: 'payment.jazzcashAccountNumber', value: '', type: 'text', label: 'JazzCash account number', description: 'JazzCash wallet number for manual transfer.', category: 'payment' },
  { key: 'payment.easypaisaQrUrl', value: '', type: 'text', label: 'Easypaisa QR image URL', description: 'Public HTTPS image URL for the Easypaisa payment QR code.', category: 'payment' },
  { key: 'payment.easypaisaAccountName', value: '', type: 'text', label: 'Easypaisa account name', description: 'Name displayed with the Easypaisa QR.', category: 'payment' },
  { key: 'payment.easypaisaAccountNumber', value: '', type: 'text', label: 'Easypaisa account number', description: 'Easypaisa wallet number for manual transfer.', category: 'payment' },
  { key: 'payment.bankQrUrl', value: '', type: 'text', label: 'Bank QR image URL', description: 'Optional public HTTPS image URL for bank transfer QR.', category: 'payment' },
  { key: 'payment.bankName', value: '', type: 'text', label: 'Bank name', description: 'Bank name for manual bank transfer.', category: 'payment' },
  { key: 'payment.bankAccountTitle', value: '', type: 'text', label: 'Bank account title', description: 'Account holder name for bank transfer.', category: 'payment' },
  { key: 'payment.bankAccountNumber', value: '', type: 'text', label: 'Bank account number / IBAN', description: 'Bank account number or IBAN for manual transfer.', category: 'payment' },
  { key: 'subscription.defaultPlan', value: 'PROFESSIONAL', type: 'select', label: 'Default Plan', description: 'Default registration plan.', category: 'subscription' },
  { key: 'subscription.expiryWarningDays', value: '7', type: 'number', label: 'Expiry Warning (days before)', description: 'Expiry warning window.', category: 'subscription' },
  { key: 'subscription.autoSuspend', value: 'false', type: 'toggle', label: 'Auto-Suspend on Expiry', description: 'Suspend schools after expiry.', category: 'subscription' },
  { key: 'email.smtpHost', value: 'smtp-relay.brevo.com', type: 'text', label: 'SMTP Host', description: 'Reference only; runtime SMTP_HOST is configured securely in Render.', category: 'email' },
  { key: 'email.smtpPort', value: '587', type: 'number', label: 'SMTP Port', description: 'Reference only; runtime SMTP_PORT is configured securely in Render.', category: 'email' },
  { key: 'email.smtpUser', value: 'Managed in Render', type: 'text', label: 'SMTP Username', description: 'SMTP_USER is a provider credential and must be configured in Render, not here.', category: 'email' },
  { key: 'email.fromName', value: 'SchoolOS Support', type: 'text', label: 'From Name', description: 'The live sender is controlled by SMTP_FROM in Render.', category: 'email' },
];

@Injectable()
export class AdminService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly mailService: MailService,
  ) {}

  async seedDefaults() {
    if ((await this.prisma.platformPlan.count()) === 0) {
      for (const plan of DEFAULT_PLANS) await this.prisma.platformPlan.create({ data: plan });
    }
    if ((await this.prisma.platformSetting.count()) === 0) {
      for (const setting of DEFAULT_SETTINGS) await this.prisma.platformSetting.upsert({ where: { key: setting.key }, create: setting, update: {} });
    }
    // Always add newly introduced payment and notification settings without overwriting admin values.
    for (const setting of DEFAULT_SETTINGS.filter((item) =>
      item.key.startsWith('payment.') ||
      item.key === 'platform.whatsappNumber' ||
      item.key.startsWith('notifications.whatsapp'),
    )) {
      await this.prisma.platformSetting.upsert({ where: { key: setting.key }, create: setting, update: {} });
    }
    if ((await this.prisma.emailTemplate.count()) === 0) {
      for (const template of DEFAULT_TEMPLATES) await this.prisma.emailTemplate.create({ data: template });
    }
  }

  async getOverview(): Promise<OverviewDto> {
    await this.seedDefaults();
    const now = new Date();
    const [totalSchools, activeSchools, trialSchools, expiredSchools] = await Promise.all([
      this.prisma.school.count({ where: { deletedAt: null } }),
      this.prisma.school.count({ where: { isActive: true, deletedAt: null } }),
      this.prisma.school.count({ where: { subscription: { plan: { in: ['TRIAL', 'FREE_TRIAL'] } }, deletedAt: null } }),
      this.prisma.school.count({ where: { subscription: { endDate: { lt: now } }, deletedAt: null } }),
    ]);
    const [pendingPayments, monthRevenueAgg, todayRevenueAgg] = await Promise.all([
      this.prisma.onboardingPayment.count({ where: { status: 'PENDING' } }),
      this.prisma.onboardingPayment.aggregate({ _sum: { amount: true }, where: { status: 'APPROVED', reviewedAt: { gte: startOfMonth(now) } } }),
      this.prisma.onboardingPayment.aggregate({ _sum: { amount: true }, where: { status: 'APPROVED', reviewedAt: { gte: startOfDay(now) } } }),
    ]);
    const pendingSchoolRequests = await this.prisma.schoolRequest.count({ where: { status: 'PENDING' } });
    const recentSchools = await this.prisma.school.findMany({ where: { deletedAt: null }, orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, name: true, createdAt: true } });
    const recentPayments = await this.prisma.onboardingPayment.findMany({ where: { status: 'PENDING' }, orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, amount: true, status: true, createdAt: true, school: { select: { name: true } } } });
    const recentActivities = await this.prisma.auditLog.findMany({ orderBy: { createdAt: 'desc' }, take: 10, select: { id: true, action: true, entity: true, createdAt: true, user: { select: { name: true } } } });
    const expiringSchools = await this.prisma.school.findMany({ where: { subscription: { endDate: { gte: now, lte: addDays(now, 30) } }, deletedAt: null }, select: { id: true, name: true, subscription: { select: { endDate: true } } } });
    const schoolsForGrowth = await this.prisma.school.findMany({ where: { deletedAt: null }, select: { createdAt: true } });
    const growthMap: Record<string, number> = {};
    schoolsForGrowth.forEach((s) => { const month = s.createdAt.toISOString().slice(0, 7); growthMap[month] = (growthMap[month] || 0) + 1; });
    const schoolGrowth = Object.entries(growthMap).map(([month, count]) => ({ month, count })).sort((a, b) => a.month.localeCompare(b.month));
    const paymentsForTimeline = await this.prisma.onboardingPayment.findMany({ where: { status: 'APPROVED', reviewedAt: { not: null } }, select: { reviewedAt: true, amount: true } });
    const revenueMap: Record<string, number> = {};
    paymentsForTimeline.forEach((p) => { if (p.reviewedAt) { const month = p.reviewedAt.toISOString().slice(0, 7); revenueMap[month] = (revenueMap[month] || 0) + p.amount; } });
    const revenueTimeline = Object.entries(revenueMap).map(([month, amount]) => ({ month, amount })).sort((a, b) => a.month.localeCompare(b.month));
    const subs = await this.prisma.subscription.findMany({ select: { plan: true } });
    const planMap: Record<string, number> = {};
    subs.forEach((s) => { planMap[s.plan] = (planMap[s.plan] || 0) + 1; });
    const planDistribution = Object.entries(planMap).map(([plan, count]) => ({ plan, count }));
    const schoolStatusList = await this.prisma.school.findMany({ where: { deletedAt: null }, select: { isActive: true } });
    const statusMap: Record<string, number> = { Active: 0, Inactive: 0 };
    schoolStatusList.forEach((s) => { const key = s.isActive ? 'Active' : 'Inactive'; statusMap[key] = (statusMap[key] || 0) + 1; });
    const statusDistribution = Object.entries(statusMap).map(([status, count]) => ({ status, count }));
    const [totalStudents, totalTeachers, activeSubscriptions] = await Promise.all([
      this.prisma.student.count({ where: { deletedAt: null } }),
      this.prisma.teacher.count({ where: { deletedAt: null } }),
      this.prisma.subscription.count({ where: { status: 'ACTIVE' } }),
    ]);
    return {
      totalSchools, activeSchools, trialSchools, expiredSchools, pendingSchoolRequests, pendingPayments,
      monthRevenue: monthRevenueAgg._sum.amount || 0, todayRevenue: todayRevenueAgg._sum.amount || 0,
      totalStudents, totalTeachers, activeSubscriptions, schoolGrowth, revenueTimeline, planDistribution, statusDistribution,
      recentSchools,
      recentPayments: recentPayments.map((p) => ({ id: p.id, schoolName: p.school?.name ?? '', amount: p.amount, status: p.status, createdAt: p.createdAt })),
      recentActivities: recentActivities.map((a) => ({ id: a.id, action: a.action, detail: `${a.action} on ${a.entity}`, time: a.createdAt, user: a.user?.name ?? 'System' })),
      expiringSchools: expiringSchools.map((s) => { const expiryDate = s.subscription?.endDate ?? now; return { id: s.id, name: s.name, expiryDate, daysLeft: Math.ceil((expiryDate.getTime() - now.getTime()) / 86400000) }; }),
    };
  }

  async getPlans() {
    await this.seedDefaults();
    const plans = await this.prisma.platformPlan.findMany({
      where: { planKey: { in: ['FREE_TRIAL', 'PROFESSIONAL', 'PREMIUM'] }, isActive: true },
      orderBy: { price: 'asc' },
    });
    return plans.map((p) => ({ ...p, features: JSON.parse(p.features || '[]') }));
  }

  async updatePlan(id: string, data: any) {
    const existing = await this.prisma.platformPlan.findUnique({ where: { id }, select: { planKey: true } });
    if (!existing || !['FREE_TRIAL', 'PROFESSIONAL', 'PREMIUM'].includes(existing.planKey)) throw new NotFoundException('Subscription plan not found');
    const updateData: any = {};
    if (data.name !== undefined) updateData.name = String(data.name);
    if (data.price !== undefined) updateData.price = Number(data.price);
    if (data.period !== undefined) updateData.period = String(data.period);
    if (data.maxStudents !== undefined) updateData.maxStudents = Number(data.maxStudents);
    if (data.maxTeachers !== undefined) updateData.maxTeachers = Number(data.maxTeachers);
    if (data.storageMb !== undefined) updateData.storageMb = Number(data.storageMb);
    if (data.supportTier !== undefined) updateData.supportTier = String(data.supportTier);
    if (data.features !== undefined) updateData.features = JSON.stringify(Array.isArray(data.features) ? data.features : String(data.features).split(',').map((v: string) => v.trim()).filter(Boolean));
    if (data.isActive !== undefined) updateData.isActive = Boolean(data.isActive);
    return this.prisma.platformPlan.update({ where: { id }, data: updateData });
  }

  async getSettings() {
    await this.seedDefaults();
    const settings = await this.prisma.platformSetting.findMany({ orderBy: [{ category: 'asc' }, { key: 'asc' }] });
    return settings.filter((setting) => setting.key !== 'subscription.trialDays');
  }
  async updateSettings(updates: { key: string; value: string }[]) { for (const update of updates) await this.updateSetting(update.key, update.value); return { success: true }; }
  async updateSetting(key: string, value: string) { return this.prisma.platformSetting.upsert({ where: { key }, create: { key, value }, update: { value } }); }

  async getEmailTemplates() { await this.seedDefaults(); return this.prisma.emailTemplate.findMany({ orderBy: { category: 'asc' } }); }
  async createEmailTemplate(data: any) { return this.prisma.emailTemplate.create({ data: { name: data.name, subject: data.subject, category: data.category || 'General', body: data.body || '', variables: JSON.stringify(data.variables || []) } }); }
  async updateEmailTemplate(id: string, data: any) { return this.prisma.emailTemplate.update({ where: { id }, data: { name: data.name, subject: data.subject, category: data.category, body: data.body, variables: data.variables ? JSON.stringify(data.variables) : undefined } }); }
  async deleteEmailTemplate(id: string) { return this.prisma.emailTemplate.delete({ where: { id } }); }

  async getEmailConnectionStatus() {
    return this.mailService.getConnectionStatus();
  }

  async sendEmailTemplateTest(id: string, to: string) {
    const template = await this.prisma.emailTemplate.findUnique({ where: { id } });
    if (!template) throw new NotFoundException('Email template not found');

    const connected = await this.mailService.verifyConnection();
    if (!connected) {
      throw new ServiceUnavailableException('SchoolOS could not connect to the configured email provider. Check the SMTP settings in Render.');
    }

    try {
      await this.mailService.sendTemplateTest(to, template.subject, template.body);
      return { success: true, template: template.name, sentTo: to };
    } catch (error: unknown) {
      const detail = error instanceof Error ? error.message : 'Unknown SMTP error';
      throw new ServiceUnavailableException(`The email provider connection is available, but the test message could not be sent: ${detail}`);
    }
  }

  async createSchoolRequest(data: any) {
    return this.prisma.schoolRequest.create({ data: {
      schoolName: data.schoolName,
      ownerName: data.ownerName || data.contactName || data.name || '',
      email: data.email,
      phone: data.phone || data.mobile || '',
      city: data.city || null,
      address: data.address || null,
      subdomain: data.subdomain || data.slug,
      requestedPlan: data.requestedPlan && ['FREE_TRIAL', 'PROFESSIONAL', 'PREMIUM'].includes(String(data.requestedPlan).toUpperCase()) ? String(data.requestedPlan).toUpperCase() : 'FREE_TRIAL',
      notes: data.notes || null,
      status: 'PENDING',
    } });
  }

  async getSchoolRequests(status?: string) {
    const where = status && status !== 'ALL' ? { status } : {};
    return this.prisma.schoolRequest.findMany({ where, orderBy: { createdAt: 'desc' } });
  }

  async getSchools() {
    return this.prisma.school.findMany({
      where: { deletedAt: null },
      orderBy: { createdAt: 'desc' },
      include: {
        subscription: true,
        users: { where: { role: 'SCHOOL_ADMIN' }, select: { id: true, name: true, email: true, isActive: true, lastLoginAt: true } },
      },
    });
  }

  async getSchoolById(id: string) {
    return this.prisma.school.findUnique({
      where: { id },
      include: {
        subscription: true,
        users: { where: { role: 'SCHOOL_ADMIN' }, select: { id: true, name: true, email: true, isActive: true, lastLoginAt: true } },
      },
    });
  }

  async updateSchool(id: string, data: any) {
    const school = await this.prisma.school.findUnique({ where: { id } });
    if (!school) throw new NotFoundException('School not found');
    return this.prisma.school.update({ where: { id }, data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.email !== undefined ? { email: data.email === null ? null : String(data.email).trim().toLowerCase() } : {}),
      ...(data.phone !== undefined ? { phone: data.phone } : {}),
      ...(data.address !== undefined ? { address: data.address } : {}),
      ...(data.city !== undefined ? { city: data.city } : {}),
      ...(data.logoUrl !== undefined ? { logoUrl: data.logoUrl } : {}),
      ...(data.isActive !== undefined ? { isActive: Boolean(data.isActive) } : {}),
    } });
  }

  async changePlan(id: string, planKey: string, _actor?: any) {
    const allowedPlans = new Set(['FREE_TRIAL', 'PROFESSIONAL', 'PREMIUM']);
    if (!allowedPlans.has(planKey)) {
      throw new BadRequestException('Please select an active SchoolOS subscription plan.');
    }
    const plan = await this.prisma.platformPlan.findFirst({ where: { planKey, isActive: true } });
    if (!plan) throw new NotFoundException('The selected SchoolOS plan is currently unavailable');
    return this.prisma.subscription.update({ where: { schoolId: id }, data: { plan: plan.planKey, amount: plan.price, currency: plan.currency, status: 'ACTIVE' } });
  }

  async extendExpiry(id: string, days: number, _actor?: any) {
    const sub = await this.prisma.subscription.findUnique({ where: { schoolId: id } });
    if (!sub) throw new NotFoundException('Subscription not found');
    if (!Number.isInteger(days) || days < 1 || days > 3660) throw new ConflictException('Extension must be between 1 and 3660 days');
    const endDate = new Date(sub.endDate); endDate.setDate(endDate.getDate() + days);
    return this.prisma.subscription.update({ where: { schoolId: id }, data: { endDate, status: 'ACTIVE' } });
  }

  async expireSchool(id: string, _actor?: any) {
    return this.prisma.$transaction([
      this.prisma.subscription.update({ where: { schoolId: id }, data: { status: 'EXPIRED' } }),
      this.prisma.school.update({ where: { id }, data: { isActive: false } }),
      this.prisma.user.updateMany({ where: { schoolId: id, role: 'SCHOOL_ADMIN' }, data: { isActive: false } }),
    ]);
  }

  async getAuditLogs(action?: string, search?: string, page = 1, limit = 50) {
    const where: any = {};
    if (action && action !== 'ALL') where.action = action;
    if (search) where.OR = [{ action: { contains: search, mode: 'insensitive' } }, { entity: { contains: search, mode: 'insensitive' } }];
    const skip = (page - 1) * limit;
    const [total, logs] = await Promise.all([
      this.prisma.auditLog.count({ where }),
      this.prisma.auditLog.findMany({ where, skip, take: limit, orderBy: { createdAt: 'desc' }, include: { user: { select: { id: true, name: true, email: true } } } }),
    ]);
    return { data: logs, total, page, limit, totalPages: Math.ceil(total / limit) };
  }

  async getReportCsv(id: string): Promise<string> {
    if (id === 'school-summary') {
      const schools = await this.prisma.school.findMany({ where: { deletedAt: null }, include: { subscription: true } });
      const rows = [['School', 'Slug', 'Status', 'Plan', 'Subscription Status', 'Expiry Date'], ...schools.map((s) => [s.name, s.slug, s.isActive ? 'Active' : 'Inactive', s.subscription?.plan || '', s.subscription?.status || '', s.subscription?.endDate?.toISOString() || ''])];
      return rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    }
    throw new NotFoundException('Report type not found');
  }

  async getPlatformUsers(search?: string, role?: string) {
    const where: any = { deletedAt: null };
    if (role && role !== 'ALL') where.role = role;
    if (search?.trim()) where.OR = [{ name: { contains: search.trim(), mode: 'insensitive' } }, { email: { contains: search.trim(), mode: 'insensitive' } }];
    return this.prisma.user.findMany({ where, orderBy: { createdAt: 'desc' }, select: { id: true, name: true, email: true, role: true, phone: true, isActive: true, lastLoginAt: true, createdAt: true, school: { select: { id: true, name: true, slug: true } } } });
  }

  private readonly databaseEntityMap: Record<string, { model: string; label: string; sensitive?: boolean }> = {
    schools: { model: 'school', label: 'Schools' },
    users: { model: 'user', label: 'Users', sensitive: true },
    students: { model: 'student', label: 'Students' },
    teachers: { model: 'teacher', label: 'Teachers' },
    parents: { model: 'parent', label: 'Parents' },
    staff: { model: 'staff', label: 'Staff' },
    academicYears: { model: 'academicYear', label: 'Academic Years' },
    classes: { model: 'class', label: 'Classes' },
    sections: { model: 'section', label: 'Sections' },
    subjects: { model: 'subject', label: 'Subjects' },
    classSubjects: { model: 'classSubject', label: 'Class Subjects' },
    attendance: { model: 'attendance', label: 'Attendance' },
    timetables: { model: 'timetable', label: 'Timetables' },
    exams: { model: 'exam', label: 'Exams' },
    examResults: { model: 'examResult', label: 'Exam Results' },
    feeStructures: { model: 'feeStructure', label: 'Fee Structures' },
    feePayments: { model: 'feePayment', label: 'Fee Payments' },
    accountEntries: { model: 'accountEntry', label: 'Account Entries' },
    leaveRequests: { model: 'leaveRequest', label: 'Leave Requests' },
    payroll: { model: 'payroll', label: 'Payroll' },
    books: { model: 'book', label: 'Books' },
    bookIssues: { model: 'bookIssue', label: 'Book Issues' },
    transportRoutes: { model: 'transportRoute', label: 'Transport Routes' },
    vehicles: { model: 'vehicle', label: 'Vehicles' },
    transportAssignments: { model: 'transportAssignment', label: 'Transport Assignments' },
    hostels: { model: 'hostel', label: 'Hostels' },
    hostelRooms: { model: 'hostelRoom', label: 'Hostel Rooms' },
    hostelAllocations: { model: 'hostelAllocation', label: 'Hostel Allocations' },
    announcements: { model: 'announcement', label: 'School Announcements' },
    notifications: { model: 'notification', label: 'Notifications' },
    homework: { model: 'homework', label: 'Homework' },
    homeworkSubmissions: { model: 'homeworkSubmission', label: 'Homework Submissions' },
    events: { model: 'event', label: 'Events' },
    documents: { model: 'document', label: 'Documents' },
    gatePasses: { model: 'gatePass', label: 'Gate Passes' },
    subscriptions: { model: 'subscription', label: 'Subscriptions' },
    onboardingPayments: { model: 'onboardingPayment', label: 'Onboarding Payments' },
    schoolRequests: { model: 'schoolRequest', label: 'School Registration Requests' },
    pendingSchoolRegistrations: { model: 'pendingSchoolRegistration', label: 'Pending School Registrations', sensitive: true },
    buildings: { model: 'building', label: 'Buildings' },
    rooms: { model: 'room', label: 'Rooms' },
    supportTickets: { model: 'supportTicket', label: 'Support Tickets' },
    ticketReplies: { model: 'ticketReply', label: 'Ticket Replies' },
    auditLogs: { model: 'auditLog', label: 'Audit Logs' },
  };

  getDatabaseEntities() {
    return Object.entries(this.databaseEntityMap).map(([key, meta]) => ({ key, label: meta.label, sensitive: Boolean(meta.sensitive) }));
  }

  async getDatabaseRecords(entity: string, schoolId?: string, search?: string, page = 1, limit = 50, includeDeleted = false) {
    const meta = this.databaseEntityMap[entity];
    if (!meta) throw new NotFoundException('Database entity not found');
    const model: any = (this.prisma as any)[meta.model];
    if (!model) throw new NotFoundException('Database model not available');
    const safePage = Math.max(1, Number.isFinite(page) ? page : 1);
    const safeLimit = Math.min(100, Math.max(1, Number.isFinite(limit) ? limit : 50));
    const where: any = {};
    const schoolScopedModels = [
      'school','user','student','teacher','parent','staff','academicYear','class','subject',
      'attendance','exam','feeStructure','feePayment','accountEntry','leaveRequest','payroll',
      'book','transportRoute','hostel','announcement','notification','homework','event',
      'gatePass','onboardingPayment','building','auditLog',
    ];
    if (schoolId && meta.model === 'school') where.id = schoolId;
    else if (schoolId && schoolScopedModels.includes(meta.model)) where.schoolId = schoolId;
    else if (schoolId) {
      // Models without a direct schoolId must still respect the selected tenant.
      // OR scopes are used where records can be reached through either parent.
      const relationScopes: Record<string, any> = {
        section: { class: { schoolId } },
        classSubject: { class: { schoolId } },
        timetable: { section: { class: { schoolId } } },
        examResult: { OR: [{ exam: { schoolId } }, { student: { schoolId } }] },
        bookIssue: { OR: [{ book: { schoolId } }, { student: { schoolId } }] },
        vehicle: { route: { schoolId } },
        transportAssignment: { OR: [{ student: { schoolId } }, { vehicle: { route: { schoolId } } }] },
        hostelRoom: { hostel: { schoolId } },
        hostelAllocation: { OR: [{ student: { schoolId } }, { room: { hostel: { schoolId } } }] },
        homeworkSubmission: { OR: [{ homework: { schoolId } }, { student: { schoolId } }] },
        document: { student: { schoolId } },
        room: { building: { schoolId } },
      };
      const relationScope = relationScopes[meta.model];
      if (relationScope) where.AND = [relationScope];
      if (['schoolRequest', 'pendingSchoolRegistration', 'supportTicket', 'ticketReply'].includes(meta.model)) {
        const selectedSchool = await this.prisma.school.findUnique({
          where: { id: schoolId },
          select: { slug: true },
        });
        const schoolSlug = selectedSchool?.slug || '__no_matching_school__';
        if (meta.model === 'schoolRequest') where.subdomain = schoolSlug;
        if (meta.model === 'pendingSchoolRegistration' || meta.model === 'supportTicket') where.schoolSlug = schoolSlug;
        if (meta.model === 'ticketReply') where.ticket = { schoolSlug };
      }
    }
    if (search?.trim()) {
      const q = search.trim();
      const fields: Record<string, string[]> = {
        school: ['name', 'slug', 'code', 'email', 'city'],
        user: ['name', 'email', 'loginId', 'phone'],
        student: ['name', 'admissionNo', 'email', 'phone', 'rollNo'],
        teacher: ['name', 'employeeNo', 'email', 'phone'],
        parent: ['name', 'email', 'phone', 'fatherName', 'motherName'],
        staff: ['name', 'employeeNo', 'email', 'phone', 'designation'],
        class: ['name'],
        section: ['name'],
        subject: ['name', 'code'],
        book: ['title', 'author', 'isbn'],
        transportRoute: ['name', 'startPoint', 'endPoint'],
        vehicle: ['vehicleNo', 'driverName'],
        hostel: ['name', 'wardenName'],
        hostelRoom: ['roomNo'],
        announcement: ['title', 'content'],
        event: ['title', 'location'],
        homework: ['title', 'description'],
        exam: ['name', 'type'],
        feeStructure: ['name', 'description'],
        schoolRequest: ['schoolName', 'ownerName', 'email', 'subdomain', 'city'],
        pendingSchoolRegistration: ['schoolName', 'schoolSlug', 'schoolCode', 'adminEmail', 'adminName', 'city'],
        supportTicket: ['ticketNo', 'schoolName', 'senderName', 'senderEmail', 'subject'],
        auditLog: ['action', 'entity', 'entityId'],
      };
      const searchFields = fields[meta.model];
      if (searchFields?.length) where.OR = searchFields.map((field) => ({ [field]: { contains: q, mode: 'insensitive' } }));
    }
    const deletedAware = ['school','user','student','teacher','parent','staff','class','section','subject','exam','book'].includes(meta.model);
    if (deletedAware && !includeDeleted) where.deletedAt = null;

    const [total, rows] = await Promise.all([
      model.count({ where }),
      model.findMany({
        where,
        skip: (safePage - 1) * safeLimit,
        take: safeLimit,
        orderBy: { id: 'desc' },
      }),
    ]);

    const data = rows.map((row: any) => {
      const copy = { ...row };
      delete copy.passwordHash;
      delete copy.token;
      delete copy.otp;
      delete copy.before;
      delete copy.after;
      return copy;
    });
    return { entity, label: meta.label, data, total, page: safePage, limit: safeLimit, totalPages: Math.ceil(total / safeLimit) };
  }

  async deleteDatabaseRecord(entity: string, id: string, permanent: boolean, actorId?: string) {
    const meta = this.databaseEntityMap[entity];
    if (!meta) throw new NotFoundException('Database entity not found');
    if (meta.model === 'user' && (await this.prisma.user.findUnique({ where: { id }, select: { role: true } }))?.role === 'SUPER_ADMIN') {
      throw new ConflictException('Super Admin accounts cannot be deleted from the database console.');
    }
    return this.prisma.$transaction(async (tx) => {
      const model: any = (tx as any)[meta.model];
      const record = await model.findUnique({ where: { id } });
      if (!record) throw new NotFoundException('Record not found');

      const softDeleteModels = ['school','user','student','teacher','parent','staff','class','section','subject','exam','book'];
      const action = !permanent && softDeleteModels.includes(meta.model)
        ? 'SOFT_DELETE'
        : 'PERMANENT_DELETE';

      if (action === 'SOFT_DELETE') {
        await model.update({ where: { id }, data: { deletedAt: new Date() } });
      } else {
        await model.delete({ where: { id } });
      }

      await tx.auditLog.create({
        data: {
          action,
          entity: meta.model,
          entityId: id,
          userId: actorId || '',
          schoolId: record.schoolId || null,
        },
      });

      return { success: true, action, id, entity };
    });
  }

  async getSupportTickets() {
    const tickets = await this.prisma.supportTicket.findMany({ orderBy: { createdAt: 'desc' }, include: { replies: { orderBy: { createdAt: 'asc' } } } });
    return tickets.map((ticket) => ({ ...ticket, replies: ticket.replies.map((reply) => ({ id: reply.id, sender: reply.sender, message: reply.message, time: reply.createdAt.toISOString() })) }));
  }

  async updateSupportTicket(id: string, status: string, replyMessage?: string) {
    const ticket = await this.prisma.supportTicket.findUnique({ where: { id } });
    if (!ticket) throw new NotFoundException('Support ticket not found');
    if (replyMessage?.trim()) await this.prisma.ticketReply.create({ data: { ticketId: id, sender: 'Super Admin', message: replyMessage.trim() } });
    return this.prisma.supportTicket.update({ where: { id }, data: { status } });
  }

  async getAnnouncements() {
    return this.prisma.platformAnnouncement.findMany({ orderBy: { createdAt: 'desc' } });
  }

  async createAnnouncement(data: { title: string; message: string; target?: string; priority?: string }) {
    return this.prisma.platformAnnouncement.create({ data: { title: data.title, message: data.message, target: data.target || 'ALL', priority: data.priority || 'NORMAL', publishedAt: new Date() } });
  }
}
