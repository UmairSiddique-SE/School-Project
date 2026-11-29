import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { PeopleService } from './people.service';
import * as bcrypt from 'bcryptjs';

export function mapStaffRole(designationOrRole: string): string {
  const normalized = (designationOrRole || '').trim().toUpperCase();
  if (normalized === 'SUPER_ADMIN') return 'SCHOOL_ADMIN'; // Prevent unauthorized privilege escalation
  if (['IT_ADMIN', 'IT ADMINISTRATOR', 'IT'].includes(normalized)) return 'IT_ADMIN';
  if (['ACCOUNTANT', 'FINANCE'].includes(normalized)) return 'ACCOUNTANT';
  if (['HR_MANAGER', 'HR', 'HR MANAGER'].includes(normalized)) return 'HR_MANAGER';
  if (['RECEPTIONIST', 'FRONT DESK'].includes(normalized)) return 'RECEPTIONIST';
  if (['LIBRARIAN', 'LIBRARY'].includes(normalized)) return 'LIBRARIAN';
  if (['SCHOOL_ADMIN', 'PRINCIPAL', 'VICE PRINCIPAL', 'ADMIN', 'COORDINATOR'].includes(normalized)) return 'SCHOOL_ADMIN';
  return 'SCHOOL_ADMIN';
}

declare module './people.service' {
  interface PeopleService {
    getStaff(schoolId: string): Promise<any>;
    createStaff(schoolId: string, data: any): Promise<any>;
    updateStaff(id: string, schoolId: string, data: any): Promise<any>;
    resetStaffPassword(id: string, schoolId: string, newPassword: string, requestingUserId?: string): Promise<any>;
    toggleStaffStatus(id: string, schoolId: string, isActive: boolean, requestingUserId?: string): Promise<any>;
  }
}

// Staff is intentionally separate from Teachers.
PeopleService.prototype.getStaff = async function (schoolId: string) {
  const service = this as any;
  if (!schoolId) throw new BadRequestException('School association missing');
  const staffMembers = await service.prisma.staff.findMany({
    where: { schoolId, deletedAt: null },
    orderBy: { name: 'asc' },
  });

  const emails = staffMembers.map((s: any) => s.email.toLowerCase());
  const users = await service.prisma.user.findMany({
    where: { schoolId, email: { in: emails, mode: 'insensitive' }, deletedAt: null },
    select: { id: true, email: true, role: true, isActive: true, lastLoginAt: true, createdAt: true },
  });
  const userByEmail = new Map<string, any>(users.map((u: any) => [u.email.toLowerCase(), u]));

  return staffMembers.map((s: any) => {
    const user: any = userByEmail.get(s.email.toLowerCase());
    return {
      ...s,
      userId: user?.id,
      role: user?.role || mapStaffRole(s.designation),
      accountStatus: user ? (user.isActive ? 'ACTIVE' : 'INACTIVE') : (s.isActive ? 'ACTIVE' : 'INACTIVE'),
      lastLoginAt: user?.lastLoginAt,
    };
  });
};

PeopleService.prototype.createStaff = async function (schoolId: string, data: any) {
  const service = this as any;
  if (!schoolId) throw new BadRequestException('School association missing');
  if (String(data?.designation || '').trim().toLowerCase() === 'teacher') {
    throw new BadRequestException('Teachers must be created and managed from the Teachers module');
  }

  const employeeNo = String(data?.employeeNo || '').trim();
  const email = String(data?.email || '').trim().toLowerCase();
  const name = String(data?.name || '').trim();
  const designation = String(data?.designation || '').trim();
  if (!employeeNo || !email || !name || !designation) {
    throw new BadRequestException('Employee No, name, email and designation are required');
  }

  const existingStaff = await service.prisma.staff.findFirst({
    where: { schoolId, OR: [{ employeeNo }, { email }], deletedAt: null },
    select: { id: true },
  });
  if (existingStaff) throw new ConflictException('A staff member with this employee no or email already exists');

  const existingUser = await service.prisma.user.findUnique({ where: { email }, select: { id: true } });
  if (existingUser) throw new ConflictException('A user with this email already exists');

  const password = String(data?.password || '');
  if (!password || password.length < 8) {
    throw new BadRequestException('A password of at least 8 characters is required');
  }
  const passwordHash = await bcrypt.hash(password, 12);
  const userRole = data?.role ? mapStaffRole(data.role) : mapStaffRole(designation);

  const result = await service.prisma.$transaction(async (tx: any) => {
    const staff = await tx.staff.create({
      data: {
        employeeNo,
        name,
        email,
        phone: data?.phone ? String(data.phone).trim() : null,
        designation,
        department: data?.department ? String(data.department).trim() : null,
        salary: data?.salary !== undefined && data.salary !== '' ? Number(data.salary) : null,
        schoolId,
      },
    });

    const user = await tx.user.create({
      data: {
        email,
        passwordHash,
        name,
        role: userRole,
        schoolId,
        phone: data?.phone ? String(data.phone).trim() : null,
        isActive: true,
        emailVerified: true,
        mustChangePassword: false,
      },
      select: { id: true, email: true, name: true, role: true },
    });

    if (data?.requestingUserId) {
      await tx.auditLog.create({
        data: {
          action: 'CREATE_STAFF',
          entity: 'Staff',
          entityId: staff.id,
          after: JSON.stringify({ name, email, employeeNo, designation, role: userRole }),
          schoolId,
          userId: data.requestingUserId,
        },
      }).catch(() => null);
    }

    return { staff, user };
  });

  return { ...result.staff, role: result.user.role, credentials: { loginId: result.user.email, password } };
};

PeopleService.prototype.updateStaff = async function (id: string, schoolId: string, data: any) {
  const service = this as any;
  if (!schoolId) throw new BadRequestException('School association missing');
  if (String(data?.designation || '').trim().toLowerCase() === 'teacher') {
    throw new BadRequestException('Teachers must be created and managed from the Teachers module');
  }
  const staff = await service.prisma.staff.findFirst({ where: { id, schoolId, deletedAt: null } });
  if (!staff) throw new NotFoundException('Staff member not found');

  const updated = await service.prisma.staff.update({
    where: { id },
    data: {
      name: data?.name ?? undefined,
      phone: data?.phone ?? undefined,
      designation: data?.designation ?? undefined,
      department: data?.department ?? undefined,
      salary: data?.salary !== undefined && data.salary !== '' ? Number(data.salary) : undefined,
      isActive: data?.isActive ?? undefined,
    },
  });

  const userUpdate: any = {};
  if (data?.role) userUpdate.role = mapStaffRole(data.role);
  else if (data?.designation) userUpdate.role = mapStaffRole(data.designation);
  if (data?.isActive !== undefined) userUpdate.isActive = Boolean(data.isActive);
  if (data?.name) userUpdate.name = data.name;
  if (data?.phone) userUpdate.phone = data.phone;

  if (Object.keys(userUpdate).length > 0) {
    await service.prisma.user.updateMany({
      where: { email: staff.email, schoolId },
      data: userUpdate,
    });
  }

  if (data?.email && String(data.email).trim().toLowerCase() !== staff.email.toLowerCase()) {
    const email = String(data.email).trim().toLowerCase();
    const duplicate = await service.prisma.user.findFirst({ where: { email, schoolId, NOT: { id: staff.id } }, select: { id: true } }).catch(() => null);
    if (duplicate) throw new ConflictException('A user with this email already exists');
    await service.prisma.user.updateMany({ where: { email: staff.email, schoolId }, data: { email } });
    await service.prisma.staff.update({ where: { id }, data: { email } });
  }

  return updated;
};

PeopleService.prototype.resetStaffPassword = async function (id: string, schoolId: string, newPassword: string, requestingUserId?: string) {
  const service = this as any;
  if (!schoolId) throw new BadRequestException('School association missing');
  const staff = await service.prisma.staff.findFirst({ where: { id, schoolId, deletedAt: null } });
  if (!staff) throw new NotFoundException('Staff member not found');

  if (!newPassword || newPassword.length < 8) {
    throw new BadRequestException('New password must be at least 8 characters');
  }

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await service.prisma.user.updateMany({
    where: { email: staff.email, schoolId },
    data: { passwordHash, mustChangePassword: false },
  });

  if (requestingUserId) {
    await service.prisma.auditLog.create({
      data: {
        action: 'RESET_STAFF_PASSWORD',
        entity: 'Staff',
        entityId: staff.id,
        after: JSON.stringify({ email: staff.email }),
        schoolId,
        userId: requestingUserId,
      },
    }).catch(() => null);
  }

  return { success: true, message: 'Password reset successfully', email: staff.email };
};

PeopleService.prototype.toggleStaffStatus = async function (id: string, schoolId: string, isActive: boolean, requestingUserId?: string) {
  const service = this as any;
  if (!schoolId) throw new BadRequestException('School association missing');
  const staff = await service.prisma.staff.findFirst({ where: { id, schoolId, deletedAt: null } });
  if (!staff) throw new NotFoundException('Staff member not found');

  await service.prisma.staff.update({
    where: { id },
    data: { isActive },
  });

  await service.prisma.user.updateMany({
    where: { email: staff.email, schoolId },
    data: { isActive },
  });

  if (requestingUserId) {
    await service.prisma.auditLog.create({
      data: {
        action: isActive ? 'ACTIVATE_STAFF' : 'DEACTIVATE_STAFF',
        entity: 'Staff',
        entityId: staff.id,
        after: JSON.stringify({ email: staff.email, isActive }),
        schoolId,
        userId: requestingUserId,
      },
    }).catch(() => null);
  }

  return { success: true, isActive };
};
