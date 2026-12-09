import { Injectable, ConflictException, NotFoundException, BadRequestException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import * as bcrypt from 'bcryptjs';
import { randomBytes } from 'crypto';
import { maskCnic, normalizeCnic } from '../../common/utils/cnic.util';
import { generateSchoolCode, roleLoginId } from '../auth/school-code.util';

const STAFF_PORTAL_ROLES = new Set(['ACCOUNTANT', 'IT_ADMIN', 'RECEPTIONIST', 'LIBRARIAN']);

@Injectable()
export class PeopleService {
  constructor(private readonly prisma: PrismaService) {}

  async getTeachers(schoolId: string, teacherEmail?: string) {
    if (teacherEmail) {
      return this.prisma.teacher.findMany({
        where: { schoolId, email: teacherEmail, deletedAt: null, isActive: true },
        select: {
          id: true,
          name: true,
          email: true,
          employeeNo: true,
        },
        orderBy: { name: 'asc' },
      });
    }
    return this.prisma.teacher.findMany({
      where: { schoolId, deletedAt: null },
      include: {
        sectionTeacher: {
          where: { deletedAt: null },
          include: {
            class: true,
            _count: { select: { students: { where: { deletedAt: null } } } },
          },
        },
        classSubjects: {
          where: { class: { schoolId, deletedAt: null } },
          include: {
            class: true,
            subject: true,
          },
        },
        payrolls: {
          orderBy: [{ year: 'desc' }, { month: 'desc' }],
          take: 6,
        },
      },
      orderBy: { name: 'asc' },
    });
  }

  async createTeacher(schoolId: string, data: any) {
    let employeeNo = data.employeeNo;
    if (!employeeNo || !String(employeeNo).trim()) {
      const currentYear = new Date().getFullYear();
      const lastTeacher = await this.prisma.teacher.findFirst({
        where: { schoolId, employeeNo: { startsWith: `EMP-${currentYear}` } },
        orderBy: { employeeNo: 'desc' },
      });
      let nextNum = 1;
      if (lastTeacher?.employeeNo) {
        const lastNum = parseInt(lastTeacher.employeeNo.split('-').pop() || '', 10);
        if (!isNaN(lastNum)) nextNum = lastNum + 1;
      }
      employeeNo = `EMP-${currentYear}-${String(nextNum).padStart(3, '0')}`;
    }

    if (!data.name || !String(data.name).trim()) throw new ConflictException('Teacher Name is required');

    const school = await this.prisma.school.findUnique({ where: { id: schoolId }, select: { name: true, code: true } });
    const schoolCode = school?.code || generateSchoolCode(school?.name || 'School');

    const rawEmail = data.email ? String(data.email).trim().toLowerCase() : '';
    const firstName = String(data.name).trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-z0-9]/g, '') || 'teacher';
    const regDigits = String(employeeNo).match(/(\d+)$/)?.[1] || String(employeeNo).replace(/\D/g, '').slice(-3) || '001';

    let email = '';
    let loginId = '';
    let customShortId = '';

    if (rawEmail) {
      if (rawEmail.includes('@')) {
        email = rawEmail;
      } else {
        customShortId = rawEmail.replace(/[^a-z0-9_-]/g, '');
        email = `${customShortId}@school.edu.pk`;
      }
    } else {
      email = `${firstName}${regDigits}@school.edu.pk`;
      let userExists = await this.prisma.user.findFirst({ where: { email, deletedAt: null } });
      let counter = 1;
      while (userExists) {
        email = `${firstName}${regDigits}_${counter}@school.edu.pk`;
        userExists = await this.prisma.user.findFirst({ where: { email, deletedAt: null } });
        counter++;
      }
    }

    loginId = roleLoginId(customShortId || `${firstName}${regDigits}`, 'teacher', schoolCode);
    let loginIdExists = await this.prisma.user.findFirst({ where: { loginId, deletedAt: null } });
    let loginCounter = 1;
    while (loginIdExists) {
      loginId = roleLoginId(`${customShortId || `${firstName}${regDigits}`}${loginCounter}`, 'teacher', schoolCode);
      loginIdExists = await this.prisma.user.findFirst({ where: { loginId, deletedAt: null } });
      loginCounter++;
    }

    const existingTeacher = await this.prisma.teacher.findFirst({ where: { schoolId, deletedAt: null, OR: [{ employeeNo }, { email }] } });
    const existingStaff = await this.prisma.staff.findFirst({ where: { schoolId, deletedAt: null, OR: [{ employeeNo }, { email }] } });
    const existingUser = await this.prisma.user.findFirst({ where: { email, deletedAt: null } });
    if (existingTeacher || existingStaff || existingUser) {
      throw new ConflictException(`A teacher or user account with Employee No "${employeeNo}" or Email/Login "${email}" already exists. Please choose a different Login ID.`);
    }
    
    let qualification = data.qualification ? String(data.qualification).trim() : 'M.Sc / M.Phil';
    if (data.specialization && String(data.specialization).trim() && !qualification.toLowerCase().includes(String(data.specialization).trim().toLowerCase())) {
      qualification = `${qualification} (${String(data.specialization).trim()})`;
    }

    const plainPassword = data.password && String(data.password).trim().length >= 6
      ? String(data.password).trim()
      : this.generate8CharPassword();
    const passwordHash = await bcrypt.hash(plainPassword, 10);

    try {
      const result = await this.prisma.$transaction(async (tx) => {
        // If there is an old deleted user with this email, delete it permanently first
        await tx.user.deleteMany({ where: { email, deletedAt: { not: null } } });

        await tx.user.create({ data: { name: data.name, email, loginId, passwordHash, role: 'TEACHER', schoolId, emailVerified: true } });
        const teacher = await tx.teacher.create({
          data: {
            employeeNo,
            name: data.name,
            email,
            phone: data.phone || null,
            gender: data.gender || 'MALE',
            qualification,
            experience: data.experience ? parseInt(data.experience, 10) : 3,
            salary: data.salary ? parseFloat(data.salary) : 45000,
            bloodGroup: data.bloodGroup || null,
            avatarUrl: data.avatarUrl || null,
            dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null,
            schoolId,
          },
        });
        return teacher;
      });
      return {
        teacher: result,
        credentials: {
          loginId,
          fullEmail: email,
          password: plainPassword,
        },
      };
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException(`A record with this ${error.meta?.target?.join(', ') || 'field'} already exists.`);
      if (error?.status) throw error;
      console.error('Error creating teacher:', error);
      throw new ConflictException('Failed to create teacher. Please check the data and try again.');
    }
  }

  async updateTeacher(id: string, schoolId: string, data: any) {
    const teacher = await this.prisma.teacher.findFirst({ where: { id, schoolId, deletedAt: null } });
    if (!teacher) throw new NotFoundException('Teacher not found');

    if (data.password && String(data.password).trim().length >= 6) {
      const passwordHash = await bcrypt.hash(String(data.password).trim(), 10);
      if (teacher.email) {
        await this.prisma.user.updateMany({
          where: { email: teacher.email, schoolId },
          data: { passwordHash },
        });
      }
    }

    return this.prisma.teacher.update({
      where: { id },
      data: {
        name: data.name ?? undefined,
        phone: data.phone ?? undefined,
        gender: data.gender ?? undefined,
        qualification: data.qualification ?? undefined,
        experience: data.experience !== undefined ? parseInt(data.experience, 10) : undefined,
        salary: data.salary !== undefined ? parseFloat(data.salary) : undefined,
        bloodGroup: data.bloodGroup ?? undefined,
        avatarUrl: data.avatarUrl ?? undefined,
        dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined,
        isActive: data.isActive ?? undefined,
      },
    });
  }

  async updateTeacherPassword(id: string, schoolId: string, password: string) {
    if (!password || password.trim().length < 6) {
      throw new BadRequestException('Password must be at least 6 characters');
    }
    const teacher = await this.prisma.teacher.findFirst({ where: { id, schoolId, deletedAt: null } });
    if (!teacher) throw new NotFoundException('Teacher not found');

    const school = await this.prisma.school.findUnique({
      where: { id: schoolId },
      select: { name: true, code: true },
    });
    const schoolCode = school?.code || generateSchoolCode(school?.name || 'School');
    const firstName = teacher.name.trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '') || 'teacher';
    const seq = teacher.employeeNo.match(/(\d+)$/)?.[1] || '001';
    const user = await this.prisma.user.findFirst({ where: { email: teacher.email, schoolId } });

    let loginId = user?.loginId || roleLoginId(`${firstName}${seq}`, 'teacher', schoolCode);
    let suffix = 1;
    while (await this.prisma.user.findFirst({
      where: { loginId, deletedAt: null, ...(user ? { id: { not: user.id } } : {}) },
      select: { id: true },
    })) {
      loginId = roleLoginId(`${firstName}${seq}${suffix++}`, 'teacher', schoolCode);
    }

    const passwordHash = await bcrypt.hash(password.trim(), 10);
    if (user) {
      await this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash, emailVerified: true, loginId },
      });
    } else {
      await this.prisma.user.create({
        data: { name: teacher.name, email: teacher.email, loginId, passwordHash, role: 'TEACHER', schoolId, emailVerified: true },
      });
    }

    return { success: true, message: 'Teacher password updated successfully', loginId, password: password.trim() };
  }

  async deleteTeacher(id: string, schoolId: string) {
    const teacher = await this.prisma.teacher.findFirst({ where: { id, schoolId } });
    if (!teacher) throw new NotFoundException('Teacher not found');
    return this.prisma.$transaction(async (tx) => {
      await tx.teacher.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } });
      await tx.user.updateMany({ where: { email: teacher.email, schoolId }, data: { isActive: false, deletedAt: new Date() } });
    });
  }

  async payTeacherSalary(id: string, schoolId: string, data: any) {
    const teacher = await this.prisma.teacher.findFirst({
      where: { id, schoolId, deletedAt: null },
    });
    if (!teacher) throw new NotFoundException('Teacher not found');

    const month = data.month === undefined || data.month === null || data.month === ''
      ? new Date().getMonth() + 1
      : Number(data.month);
    const year = data.year === undefined || data.year === null || data.year === ''
      ? new Date().getFullYear()
      : Number(data.year);
    const basicSalary = Number(data.basicSalary ?? teacher.salary ?? 0);
    const allowances = Number(data.allowances ?? 0);
    const deductions = Number(data.deductions ?? 0);

    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new BadRequestException('Month must be between 1 and 12');
    }
    if (!Number.isInteger(year) || year < 2000 || year > 2200) {
      throw new BadRequestException('Enter a valid payroll year');
    }
    if (![basicSalary, allowances, deductions].every(Number.isFinite)) {
      throw new BadRequestException('Salary amounts must be valid numbers');
    }
    if (basicSalary < 0 || allowances < 0 || deductions < 0) {
      throw new BadRequestException('Salary amounts cannot be negative');
    }
    if (deductions > basicSalary + allowances) {
      throw new BadRequestException('Deductions cannot exceed salary plus allowances');
    }

    const netSalary = basicSalary + allowances - deductions;
    const paidDate = new Date();

    // Keep the payroll record and ledger entry atomic so a failed ledger write
    // cannot leave a salary marked as paid without its accounting entry.
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.payroll.findFirst({
          where: { teacherId: id, schoolId, month, year },
        });

        if (existing?.isPaid) {
          throw new ConflictException('Salary has already been paid for this teacher and month');
        }

        const payroll = existing
          ? await tx.payroll.update({
              where: { id: existing.id },
              data: { basicSalary, allowances, deductions, netSalary, isPaid: true, paidDate },
            })
          : await tx.payroll.create({
              data: {
                month,
                year,
                basicSalary,
                allowances,
                deductions,
                netSalary,
                isPaid: true,
                paidDate,
                schoolId,
                teacherId: id,
              },
            });

        await tx.accountEntry.create({
          data: {
            type: 'EXPENSE',
            category: 'SALARY',
            description: `Salary paid to ${teacher.name} (${teacher.employeeNo}) for ${month}/${year}`,
            amount: netSalary,
            date: paidDate,
            reference: `PAY-${year}-${month}-${teacher.employeeNo}`,
            schoolId,
            payrollId: payroll.id,
          },
        });

        return payroll;
      });
    } catch (error: any) {
      // The database uniqueness constraints are the final guard against two
      // simultaneous salary submissions creating duplicate payroll/ledger rows.
      if (error?.code === 'P2002') {
        throw new ConflictException('Salary has already been paid for this teacher and month');
      }
      throw error;
    }
  }

  async payStaffSalary(id: string, schoolId: string, data: any) {
    const staff = await this.prisma.staff.findFirst({
      where: { id, schoolId, deletedAt: null },
    });
    if (!staff) throw new NotFoundException('Staff member not found');

    const month = data.month === undefined || data.month === null || data.month === ''
      ? new Date().getMonth() + 1
      : Number(data.month);
    const year = data.year === undefined || data.year === null || data.year === ''
      ? new Date().getFullYear()
      : Number(data.year);
    const basicSalary = Number(data.basicSalary ?? staff.salary ?? 0);
    const allowances = Number(data.allowances ?? 0);
    const deductions = Number(data.deductions ?? 0);

    if (!Number.isInteger(month) || month < 1 || month > 12) {
      throw new BadRequestException('Month must be between 1 and 12');
    }
    if (!Number.isInteger(year) || year < 2000 || year > 2200) {
      throw new BadRequestException('Enter a valid payroll year');
    }
    if (![basicSalary, allowances, deductions].every(Number.isFinite)) {
      throw new BadRequestException('Salary amounts must be valid numbers');
    }
    if (basicSalary < 0 || allowances < 0 || deductions < 0) {
      throw new BadRequestException('Salary amounts cannot be negative');
    }
    if (deductions > basicSalary + allowances) {
      throw new BadRequestException('Deductions cannot exceed salary plus allowances');
    }

    const netSalary = basicSalary + allowances - deductions;
    const paidDate = new Date();

    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.payroll.findFirst({
          where: { staffId: id, schoolId, month, year },
        });

        if (existing?.isPaid) {
          throw new ConflictException('Salary has already been paid for this staff member and month');
        }

        const payroll = existing
          ? await tx.payroll.update({
              where: { id: existing.id },
              data: { basicSalary, allowances, deductions, netSalary, isPaid: true, paidDate },
            })
          : await tx.payroll.create({
              data: {
                month,
                year,
                basicSalary,
                allowances,
                deductions,
                netSalary,
                isPaid: true,
                paidDate,
                schoolId,
                staffId: id,
                teacherId: null,
              },
            });

        await tx.accountEntry.create({
          data: {
            type: 'EXPENSE',
            category: 'SALARY',
            description: `Salary paid to ${staff.name} (${staff.employeeNo}) for ${month}/${year}`,
            amount: netSalary,
            date: paidDate,
            reference: `PAY-${year}-${month}-${staff.employeeNo}`,
            schoolId,
            payrollId: payroll.id,
          },
        });

        return payroll;
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        throw new ConflictException('Salary has already been paid for this staff member and month');
      }
      throw error;
    }
  }

  async assignTeacherSection(id: string, schoolId: string, sectionId: string) {
    const teacher = await this.prisma.teacher.findFirst({ where: { id, schoolId, deletedAt: null } });
    if (!teacher) throw new NotFoundException('Teacher not found');
    const section = await this.prisma.section.findFirst({
      where: { id: sectionId, class: { schoolId }, deletedAt: null },
    });
    if (!section) throw new NotFoundException('Section not found in this school');
    return this.prisma.section.update({
      where: { id: sectionId },
      data: { teacherId: id },
    });
  }

  async unassignTeacherSection(sectionId: string, schoolId: string) {
    const section = await this.prisma.section.findFirst({
      where: { id: sectionId, class: { schoolId }, deletedAt: null },
    });
    if (!section) throw new NotFoundException('Section not found in this school');
    return this.prisma.section.update({
      where: { id: sectionId },
      data: { teacherId: null },
    });
  }

  async assignTeacherSubject(id: string, schoolId: string, data: { classId: string; subjectId: string }) {
    const teacher = await this.prisma.teacher.findFirst({ where: { id, schoolId, deletedAt: null } });
    if (!teacher) throw new NotFoundException('Teacher not found');
    const schoolClass = await this.prisma.class.findFirst({ where: { id: data.classId, schoolId, deletedAt: null } });
    if (!schoolClass) throw new NotFoundException('Class not found');
    const subject = await this.prisma.subject.findFirst({ where: { id: data.subjectId, schoolId, deletedAt: null } });
    if (!subject) throw new NotFoundException('Subject not found');

    const existing = await this.prisma.classSubject.findFirst({
      where: { classId: data.classId, subjectId: data.subjectId },
    });
    if (existing) {
      return this.prisma.classSubject.update({
        where: { id: existing.id },
        data: { teacherId: id },
      });
    }
    return this.prisma.classSubject.create({
      data: { classId: data.classId, subjectId: data.subjectId, teacherId: id },
    });
  }

  async unassignTeacherSubject(classSubjectId: string, schoolId: string) {
    const assignment = await this.prisma.classSubject.findFirst({
      where: { id: classSubjectId, class: { schoolId, deletedAt: null } },
    });
    if (!assignment) throw new NotFoundException('Subject assignment not found');
    return this.prisma.classSubject.update({
      where: { id: classSubjectId },
      data: { teacherId: null },
    });
  }

  async getStudents(schoolId: string) {
    const students = await this.prisma.student.findMany({
      where: { schoolId, deletedAt: null },
      include: {
        section: {
          include: {
            class: true,
            teacher: { select: { id: true, name: true, email: true } },
          },
        },
        parents: {
          include: {
            parent: true,
          },
        },
      },
      orderBy: { name: 'asc' },
    });
    const seenIds = new Set<string>();
    const seenAdmissionNos = new Set<string>();
    return students.filter((student) => {
      const admissionNo = String(student.admissionNo || '').trim().toLowerCase();
      if (seenIds.has(student.id) || (admissionNo && seenAdmissionNos.has(admissionNo))) return false;
      seenIds.add(student.id);
      if (admissionNo) seenAdmissionNos.add(admissionNo);
      return true;
    });
  }

  private generate8CharPassword(): string {
    const chars = '23456789abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ';
    let result = '';
    for (let i = 0; i < 8; i++) {
      result += chars.charAt(Math.floor(Math.random() * chars.length));
    }
    return result;
  }

  async createStudent(schoolId: string, data: any) {
    let admissionNo = data.admissionNo;
    if (!admissionNo) {
      const currentYear = new Date().getFullYear();
      const lastStudent = await this.prisma.student.findFirst({ where: { schoolId, admissionNo: { startsWith: `ADM-${currentYear}` } }, orderBy: { admissionNo: 'desc' } });
      let nextNum = 1;
      if (lastStudent) { const lastNum = parseInt(lastStudent.admissionNo.split('-').pop() || '', 10); if (!isNaN(lastNum)) nextNum = lastNum + 1; }
      admissionNo = `ADM-${currentYear}-${String(nextNum).padStart(4, '0')}`;
    }
    let rollNo = data.rollNo;
    if (!rollNo && data.sectionId) {
      const section = await this.prisma.section.findFirst({ where: { id: data.sectionId, class: { schoolId } } });
      if (!section) throw new BadRequestException('Selected section does not belong to this school');
      const lastInSection = await this.prisma.student.findFirst({ where: { sectionId: data.sectionId, deletedAt: null }, orderBy: { rollNo: 'desc' } });
      let nextRoll = 1;
      if (lastInSection?.rollNo) { const lastRoll = parseInt(lastInSection.rollNo, 10); if (!isNaN(lastRoll)) nextRoll = lastRoll + 1; }
      rollNo = String(nextRoll);
    } else if (data.sectionId) {
      const section = await this.prisma.section.findFirst({ where: { id: data.sectionId, class: { schoolId } } });
      if (!section) throw new BadRequestException('Selected section does not belong to this school');
    }
    if (!data.name) throw new ConflictException('Student name is required');
    const existing = await this.prisma.student.findUnique({ where: { admissionNo } });
    if (existing) throw new ConflictException('Student with this Admission No already exists');

    const school = await this.prisma.school.findUnique({ where: { id: schoolId }, select: { name: true, code: true } });
    const schoolCode = school?.code || generateSchoolCode(school?.name || 'School');

    const firstName = data.name.trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '');
    const regDigits = admissionNo.replace(/\D/g, '');
    const lastNumSeq = parseInt(admissionNo.split('-').pop() || '', 10);
    const shortSeq = isNaN(lastNumSeq) ? regDigits.slice(-3) : String(lastNumSeq);

    const suppliedPassword = data.password ? String(data.password).trim() : '';
    if (suppliedPassword && suppliedPassword.length < 8) {
      throw new BadRequestException('Student password must be at least 8 characters');
    }
    const generatedPassword = suppliedPassword || randomBytes(12).toString('base64url');
    const passwordHash = await bcrypt.hash(generatedPassword, 12);
    const email = data.email || `${admissionNo.toLowerCase().replace(/[^a-z0-9]/g, '')}@school.edu.pk`;
    let loginId = roleLoginId(`${firstName}${shortSeq}`, 'student', schoolCode);
    let loginIdExists = await this.prisma.user.findFirst({ where: { loginId, deletedAt: null } });
    let loginCounter = 1;
    while (loginIdExists) {
      loginId = roleLoginId(`${firstName}${shortSeq}${loginCounter}`, 'student', schoolCode);
      loginIdExists = await this.prisma.user.findFirst({ where: { loginId, deletedAt: null } });
      loginCounter++;
    }
    const existingUser = await this.prisma.user.findUnique({ where: { email } });
    if (existingUser) throw new ConflictException(`A user account with email "${email}" already exists. Please use a different email.`);
    let generatedParentPassword: string | null = null;
    let generatedParentEmail: string | null = null;
    try {
      const student = await this.prisma.$transaction(async (tx) => {
        await tx.user.create({ data: { name: data.name, email, loginId, passwordHash, role: 'STUDENT', schoolId, emailVerified: true, mustChangePassword: true } });
        const createdStudent = await tx.student.create({ data: { admissionNo, name: data.name, avatarUrl: data.avatarUrl || null, rollNo, email, phone: data.phone || data.studentMobile || null, address: data.address || data.currentAddress || null, gender: data.gender || 'MALE', dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : null, bloodGroup: data.bloodGroup || null, religion: data.religion || null, sectionId: data.sectionId || null, status: data.status || 'ACTIVE', session: data.session || null, bFormNumber: data.bFormNumber || null, currentAddress: data.currentAddress || null, permanentAddress: data.permanentAddress || null, emergencyContact: data.emergencyContact || null, previousSchool: data.previousSchool || null, previousClass: data.previousClass || null, leavingCertificateUrl: data.leavingCertificateUrl || null, admissionType: data.admissionType || 'NEW', previousAcademicRecord: data.previousAcademicRecord || null, medicalNotes: data.medicalNotes || null, specialRequirements: data.specialRequirements || null, transportRequired: data.transportRequired === true || data.transportRequired === 'true', hostelRequired: data.hostelRequired === true || data.hostelRequired === 'true', remarks: data.remarks || null, electiveSubjectIds: Array.isArray(data.electiveSubjectIds) ? data.electiveSubjectIds : [], schoolId } });
        if (data.fatherName || data.motherName || data.guardianName) {
          const parentName = data.fatherName || data.guardianName || data.motherName || 'Parent of ' + data.name;
          const parentEmail = data.parentEmail ? String(data.parentEmail).trim().toLowerCase() : `${admissionNo.toLowerCase().replace(/[^a-z0-9]/g, '')}_parent@school.edu.pk`;
          generatedParentEmail = parentEmail;
          const suppliedParentPassword = data.parentPassword ? String(data.parentPassword).trim() : '';
          if (suppliedParentPassword && suppliedParentPassword.length < 8) {
            throw new BadRequestException('Parent password must be at least 8 characters');
          }
          let parentUser = await tx.user.findUnique({ where: { email: parentEmail } });
          if (!parentUser) {
            const rawParentPass = suppliedParentPassword || randomBytes(12).toString('base64url');
            if (!suppliedParentPassword) generatedParentPassword = rawParentPass;
            const parentPasswordHash = await bcrypt.hash(rawParentPass, 12);
            parentUser = await tx.user.create({
              data: { name: parentName, email: parentEmail, passwordHash: parentPasswordHash, role: 'PARENT', schoolId },
            });
          } else if (
            parentUser.schoolId !== schoolId ||
            parentUser.role !== 'PARENT' ||
            parentUser.deletedAt ||
            !parentUser.isActive
          ) {
            throw new ConflictException('This parent email is already linked to another or inactive account. Please verify the email or contact support.');
          }

          let parent = await tx.parent.findFirst({
            where: { userId: parentUser.id, schoolId, deletedAt: null },
          });
          if (!parent) {
            const archivedParent = await tx.parent.findFirst({
              where: { userId: parentUser.id, schoolId, deletedAt: { not: null } },
              select: { id: true },
            });
            if (archivedParent) {
              throw new ConflictException('This parent profile is archived. Reactivate it before linking another student.');
            }
            parent = await tx.parent.create({
              data: {
                name: parentName,
                email: parentEmail,
                phone: data.fatherMobile1 || data.guardianMobile || data.motherMobile || '0000000000',
                relation: data.fatherName ? 'FATHER' : data.guardianName ? 'GUARDIAN' : 'MOTHER',
                fatherName: data.fatherName || null,
                fatherMobile1: data.fatherMobile1 || null,
                fatherMobile2: data.fatherMobile2 || null,
                fatherWhatsapp: data.fatherWhatsapp || null,
                fatherCnic: data.fatherCnic || null,
                fatherOccupation: data.fatherOccupation || null,
                fatherStatus: data.fatherStatus || 'ALIVE',
                motherName: data.motherName || null,
                motherMobile: data.motherMobile || null,
                motherCnic: data.motherCnic || null,
                motherOccupation: data.motherOccupation || null,
                guardianName: data.guardianName || null,
                guardianRelation: data.guardianRelation || null,
                guardianMobile: data.guardianMobile || null,
                addressCountry: data.addressCountry || data.country || null,
                addressProvince: data.addressProvince || data.province || null,
                addressCity: data.addressCity || data.district || null,
                addressLine: data.addressLine || data.currentAddress || data.address || null,
                schoolId,
                userId: parentUser.id,
              },
            });
          }
          await tx.studentParent.create({
            data: { studentId: createdStudent.id, parentId: parent.id, isPrimary: true },
          });
        }
        return createdStudent;
      });
      return {
        student,
        credentials: {
          loginId,
          admissionNo,
          fullEmail: email,
          password: generatedPassword,
          parentPassword: generatedParentPassword,
          parentEmail: generatedParentEmail,
        },
      };
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException(`A record with this ${error.meta?.target?.join(', ') || 'field'} already exists. Please check for duplicates.`);
      if (error?.status) throw error;
      console.error('Error creating student:', error);
      throw new ConflictException('Failed to create student. Please check the data and try again.');
    }
  }

  async updateStudent(id: string, schoolId: string, data: any) {
    const student = await this.prisma.student.findFirst({ where: { id, schoolId, deletedAt: null } });
    if (!student) throw new NotFoundException('Student not found');
    if (data.sectionId) {
      const section = await this.prisma.section.findFirst({ where: { id: data.sectionId, class: { schoolId } } });
      if (!section) throw new BadRequestException('Selected section does not belong to this school');
    }
    const updatedStudent = await this.prisma.student.update({ where: { id }, data: { name: data.name ?? undefined, avatarUrl: data.avatarUrl ?? undefined, rollNo: data.rollNo ?? undefined, phone: data.phone ?? undefined, address: data.address ?? data.currentAddress ?? undefined, gender: data.gender ?? undefined, dateOfBirth: data.dateOfBirth ? new Date(data.dateOfBirth) : undefined, bloodGroup: data.bloodGroup ?? undefined, religion: data.religion ?? undefined, sectionId: data.sectionId ?? undefined, isActive: data.isActive ?? undefined, status: data.status ?? undefined, session: data.session ?? undefined, bFormNumber: data.bFormNumber ?? undefined, currentAddress: data.currentAddress ?? undefined, permanentAddress: data.permanentAddress ?? undefined, emergencyContact: data.emergencyContact ?? undefined, previousSchool: data.previousSchool ?? undefined, previousClass: data.previousClass ?? undefined, admissionType: data.admissionType ?? undefined, transportRequired: data.transportRequired !== undefined ? (data.transportRequired === true || data.transportRequired === 'true') : undefined, hostelRequired: data.hostelRequired !== undefined ? (data.hostelRequired === true || data.hostelRequired === 'true') : undefined, remarks: data.remarks ?? undefined, electiveSubjectIds: Array.isArray(data.electiveSubjectIds) ? data.electiveSubjectIds : undefined } });
    
    // If admin updated student password
    if (data.password && String(data.password).trim().length >= 6) {
      const passwordHash = await bcrypt.hash(String(data.password).trim(), 10);
      if (student.email) {
        await this.prisma.user.updateMany({
          where: { email: student.email, schoolId },
          data: { passwordHash, mustChangePassword: true },
        });
      }
    }

    if (data.fatherName || data.motherName || data.guardianName || data.fatherMobile1 || data.motherMobile || data.fatherWhatsapp || data.fatherStatus) {
      const studentParent = await this.prisma.studentParent.findFirst({ where: { studentId: id, isPrimary: true, parent: { schoolId } } });
      if (studentParent) await this.prisma.parent.update({ where: { id: studentParent.parentId }, data: { fatherName: data.fatherName ?? undefined, fatherMobile1: data.fatherMobile1 ?? undefined, fatherMobile2: data.fatherMobile2 ?? undefined, fatherWhatsapp: data.fatherWhatsapp ?? undefined, fatherCnic: data.fatherCnic ?? undefined, fatherOccupation: data.fatherOccupation ?? undefined, fatherStatus: data.fatherStatus ?? undefined, motherName: data.motherName ?? undefined, motherMobile: data.motherMobile ?? undefined, motherCnic: data.motherCnic ?? undefined, motherOccupation: data.motherOccupation ?? undefined, guardianName: data.guardianName ?? undefined, guardianRelation: data.guardianRelation ?? undefined, guardianMobile: data.guardianMobile ?? undefined, addressLine: data.currentAddress ?? data.address ?? undefined } });
    }
    return updatedStudent;
  }

  async updateStudentPassword(id: string, schoolId: string, password: string) {
    if (!password || password.trim().length < 6) {
      throw new BadRequestException('Password must be at least 6 characters');
    }
    const student = await this.prisma.student.findFirst({ where: { id, schoolId, deletedAt: null } });
    if (!student) throw new NotFoundException('Student not found');
    const passwordHash = await bcrypt.hash(password.trim(), 10);
    const email = student.email || `${student.admissionNo.toLowerCase().replace(/[^a-z0-9]/g, '')}@school.edu.pk`;
    const user = await this.prisma.user.findFirst({ where: { email, schoolId } });
    if (user) {
      await this.prisma.user.update({ where: { id: user.id }, data: { passwordHash, emailVerified: true, mustChangePassword: true } });
    } else {
      const school = await this.prisma.school.findUnique({ where: { id: schoolId }, select: { name: true, code: true } });
      const schoolCode = school?.code || generateSchoolCode(school?.name || 'School');
      const firstName = student.name.trim().split(/\s+/)[0].toLowerCase().replace(/[^a-z0-9]/g, '') || 'student';
      const seq = student.admissionNo.replace(/\D/g, '').slice(-4) || '001';
      const loginId = roleLoginId(`${firstName}${seq}`, 'student', schoolCode);
      await this.prisma.user.create({
        data: { name: student.name, email, loginId, passwordHash, role: 'STUDENT', schoolId, emailVerified: true, mustChangePassword: true },
      });
    }
    return { success: true, message: 'Student password updated successfully', loginId: user?.loginId || email, password: password.trim() };
  }

  async deleteStudent(id: string, schoolId: string) {
    const student = await this.prisma.student.findFirst({ where: { id, schoolId } });
    if (!student) throw new NotFoundException('Student not found');
    return this.prisma.$transaction(async (tx) => { await tx.student.update({ where: { id }, data: { deletedAt: new Date(), isActive: false } }); if (student.email) await tx.user.updateMany({ where: { email: student.email, schoolId }, data: { isActive: false, deletedAt: new Date() } }); });
  }

  async getParents(schoolId: string) {
    const parents = await this.prisma.parent.findMany({
      where: { schoolId, deletedAt: null },
      include: {
        students: {
          where: { student: { deletedAt: null } },
          include: {
            student: {
              select: { id: true, name: true, admissionNo: true, rollNo: true, section: { select: { name: true, class: { select: { name: true } } } } },
            },
          },
        },
      },
      orderBy: { name: 'asc' },
    });
    return parents.map((parent) => {
      const { fatherCnic, motherCnic, ...safeParent } = parent;
      return {
        ...safeParent,
        fatherCnicMasked: maskCnic(fatherCnic),
        motherCnicMasked: maskCnic(motherCnic),
      };
    });
  }

  async lookupParentByCnic(schoolId: string, rawCnic: string) {
    const normalized = normalizeCnic(rawCnic);
    if (!normalized) throw new BadRequestException('Enter a valid 13-digit CNIC.');
    const parentIds = await this.prisma.$queryRaw<Array<{ id: string }>>`
      SELECT "id"
      FROM "Parent"
      WHERE "schoolId" = ${schoolId}
        AND "deletedAt" IS NULL
        AND (
          regexp_replace(COALESCE("fatherCnic", ''), '[^0-9]', '', 'g') = ${normalized}
          OR regexp_replace(COALESCE("motherCnic", ''), '[^0-9]', '', 'g') = ${normalized}
        )
      LIMIT 25
    `;
    if (!parentIds.length) return [];
    const parents = await this.prisma.parent.findMany({
      where: { id: { in: parentIds.map((row) => row.id) }, schoolId, deletedAt: null },
      include: {
        students: {
          where: { student: { deletedAt: null } },
          include: {
            student: {
              select: {
                id: true, name: true, admissionNo: true, rollNo: true,
                section: { select: { name: true, class: { select: { name: true } } } },
              },
            },
          },
        },
      },
    });
    return parents.map((parent) => {
      const { fatherCnic, motherCnic, ...safeParent } = parent;
      return {
        ...safeParent,
        fatherCnicMasked: maskCnic(fatherCnic),
        motherCnicMasked: maskCnic(motherCnic),
        children: parent.students.map((link) => link.student),
      };
    });
  }

  async linkStudentToParent(
    schoolId: string,
    dto: { studentId: string; parentId: string; confirmed?: boolean; isPrimary?: boolean },
  ) {
    if (!dto.confirmed) {
      throw new BadRequestException('Admin confirmation is required before linking an existing parent.');
    }
    const [student, parent] = await Promise.all([
      this.prisma.student.findFirst({
        where: { id: dto.studentId, schoolId, deletedAt: null },
        select: { id: true },
      }),
      this.prisma.parent.findFirst({
        where: { id: dto.parentId, schoolId, deletedAt: null },
        select: { id: true },
      }),
    ]);
    if (!student) throw new NotFoundException('Student not found in this school.');
    if (!parent) throw new NotFoundException('Parent not found in this school.');

    try {
      const link = await this.prisma.studentParent.create({
        data: { studentId: student.id, parentId: parent.id, isPrimary: Boolean(dto.isPrimary) },
      });
      return { linked: true, alreadyLinked: false, link };
    } catch (error: any) {
      if (error?.code === 'P2002') {
        const existing = await this.prisma.studentParent.findUnique({
          where: { studentId_parentId: { studentId: student.id, parentId: parent.id } },
        });
        return { linked: true, alreadyLinked: true, link: existing };
      }
      throw error;
    }
  }

  async createParent(schoolId: string, data: any) {
    const name = String(data?.name || '').trim();
    const email = String(data?.email || '').trim().toLowerCase();
    const phone = String(data?.phone || '').trim();
    const phoneDigits = phone.replace(/\D/g, '');
    const password = String(data?.password || '').trim();
    if (!name) throw new BadRequestException('Parent name is required.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith('@parent.edu')) {
      throw new BadRequestException('Enter a real parent email address that can receive login OTPs.');
    }
    if (phoneDigits.length < 10 || phoneDigits.length > 15) {
      throw new BadRequestException('Enter a valid parent phone number.');
    }
    if (password.length < 12) throw new BadRequestException('A password of at least 12 characters is required.');
    const passwordHash = await bcrypt.hash(password, 12);
    try {
      return await this.prisma.$transaction(async (tx) => {
        if (data.studentId) {
          const student = await tx.student.findFirst({ where: { id: data.studentId, schoolId, deletedAt: null } });
          if (!student) throw new BadRequestException('Selected student does not belong to this school.');
        }
        const user = await tx.user.create({
          data: { name, email, phone, passwordHash, role: 'PARENT', schoolId },
        });
        const parent = await tx.parent.create({
          data: { name, email, phone, relation: data.relation || 'Parent', schoolId, userId: user.id },
        });
        if (data.studentId) {
          await tx.studentParent.create({
            data: { parentId: parent.id, studentId: data.studentId, isPrimary: true },
          });
        }
        return parent;
      });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('A parent account with this email already exists in SchoolOS.');
      throw error;
    }
  }

  async getPayrolls(schoolId: string, month?: number, year?: number) {
    if (month !== undefined && (!Number.isInteger(month) || month < 1 || month > 12)) throw new BadRequestException('Month must be between 1 and 12.');
    if (year !== undefined && (!Number.isInteger(year) || year < 2000 || year > 2200)) throw new BadRequestException('Enter a valid payroll year.');
    return this.prisma.payroll.findMany({
      where: {
        schoolId,
        ...(month !== undefined ? { month } : {}),
        ...(year !== undefined ? { year } : {}),
      },
      include: {
        staff: { select: { id: true, name: true, employeeNo: true, designation: true } },
        teacher: { select: { id: true, name: true, employeeNo: true } },
      },
      orderBy: [{ year: 'desc' }, { month: 'desc' }, { createdAt: 'desc' }],
    });
  }

  async generatePayroll(
    schoolId: string,
    dto: { staffId?: string; teacherId?: string; month: number; year: number; basicSalary: number; allowances?: number; deductions?: number },
  ) {
    if (Boolean(dto.staffId) === Boolean(dto.teacherId)) {
      throw new BadRequestException('Select exactly one staff member or teacher.');
    }
    const month = Number(dto.month);
    const year = Number(dto.year);
    const basicSalary = Number(dto.basicSalary);
    const allowances = Number(dto.allowances ?? 0);
    const deductions = Number(dto.deductions ?? 0);
    if (!Number.isInteger(month) || month < 1 || month > 12) throw new BadRequestException('Month must be between 1 and 12.');
    if (!Number.isInteger(year) || year < 2000 || year > 2200) throw new BadRequestException('Enter a valid payroll year.');
    if (![basicSalary, allowances, deductions].every(Number.isFinite) || basicSalary < 0 || allowances < 0 || deductions < 0) {
      throw new BadRequestException('Salary amounts must be valid non-negative numbers.');
    }
    if (deductions > basicSalary + allowances) throw new BadRequestException('Deductions cannot exceed salary plus allowances.');

    if (dto.teacherId) {
      const teacher = await this.prisma.teacher.findFirst({
        where: { id: dto.teacherId, schoolId, deletedAt: null },
        select: { id: true },
      });
      if (!teacher) throw new NotFoundException('Teacher not found in this school.');
    } else if (dto.staffId) {
      const staff = await this.prisma.staff.findFirst({
        where: { id: dto.staffId, schoolId, deletedAt: null },
        select: { id: true },
      });
      if (!staff) throw new NotFoundException('Staff member not found in this school.');
    }

    try {
      return await this.prisma.payroll.create({
        data: {
          schoolId,
          staffId: dto.staffId || null,
          teacherId: dto.teacherId || null,
          month,
          year,
          basicSalary,
          allowances,
          deductions,
          netSalary: basicSalary + allowances - deductions,
          isPaid: false,
        },
        include: {
          staff: { select: { id: true, name: true, employeeNo: true } },
          teacher: { select: { id: true, name: true, employeeNo: true } },
        },
      });
    } catch (error: any) {
      if (error?.code === 'P2002') throw new ConflictException('Payroll for this employee and month already exists.');
      throw error;
    }
  }

  async markPayrollPaid(schoolId: string, payrollId: string) {
    return this.prisma.$transaction(async (tx) => {
      const payroll = await tx.payroll.findFirst({
        where: { id: payrollId, schoolId },
        include: {
          staff: { select: { name: true, employeeNo: true } },
          teacher: { select: { name: true, employeeNo: true } },
        },
      });
      if (!payroll) throw new NotFoundException('Payroll record not found.');
      const paid = await tx.payroll.updateMany({
        where: { id: payrollId, schoolId, isPaid: false },
        data: { isPaid: true, paidDate: new Date() },
      });
      if (paid.count !== 1) throw new ConflictException('Payroll has already been paid.');
      await tx.accountEntry.create({
        data: {
          schoolId,
          type: 'EXPENSE',
          category: 'SALARY',
          description: `Salary payout for ${payroll.teacher?.name || payroll.staff?.name || 'employee'} (${payroll.month}/${payroll.year})`,
          amount: payroll.netSalary,
          date: new Date(),
          reference: `PAYROLL-${payroll.id}`,
          payrollId: payroll.id,
        },
      });
      return tx.payroll.findUnique({ where: { id: payroll.id } });
    });
  }

  async getLeaveRequests(schoolId: string, user: any, status?: string) {
    const where: any = { schoolId, ...(status ? { status: String(status).toUpperCase() } : {}) };
    if (user?.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({ where: { schoolId, email: user.email, deletedAt: null }, select: { id: true } });
      where.teacherId = teacher?.id || '__no_matching_teacher__';
    } else if (STAFF_PORTAL_ROLES.has(user?.role)) {
      const staff = await this.prisma.staff.findFirst({ where: { schoolId, email: user.email, deletedAt: null }, select: { id: true } });
      where.staffId = staff?.id || '__no_matching_staff__';
    }
    return this.prisma.leaveRequest.findMany({
      where,
      include: {
        staff: { select: { id: true, name: true, employeeNo: true, designation: true } },
        teacher: { select: { id: true, name: true, employeeNo: true } },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async createLeaveRequest(
    schoolId: string,
    user: any,
    dto: { staffId?: string; teacherId?: string; type: string; startDate: string; endDate: string; reason: string },
  ) {
    let staffId = dto.staffId;
    let teacherId = dto.teacherId;
    if (user?.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({ where: { schoolId, email: user.email, deletedAt: null }, select: { id: true } });
      if (!teacher) throw new NotFoundException('Teacher profile not found.');
      teacherId = teacher.id;
      staffId = undefined;
    } else if (STAFF_PORTAL_ROLES.has(user?.role)) {
      const staff = await this.prisma.staff.findFirst({ where: { schoolId, email: user.email, deletedAt: null }, select: { id: true } });
      if (!staff) throw new NotFoundException('Staff profile not found.');
      staffId = staff.id;
      teacherId = undefined;
    } else if (Boolean(staffId) === Boolean(teacherId)) {
      throw new BadRequestException('Select exactly one staff member or teacher.');
    }
    const startDate = new Date(dto.startDate);
    const endDate = new Date(dto.endDate);
    const leaveType = String(dto.type || '').trim().toUpperCase();
    if (!['CASUAL', 'SICK', 'ANNUAL', 'EMERGENCY', 'MATERNITY', 'PATERNITY', 'OTHER'].includes(leaveType)) throw new BadRequestException('Select a valid leave type.');
    if (!dto.reason?.trim() || dto.reason.trim().length > 2000) throw new BadRequestException('Leave reason is required and cannot exceed 2,000 characters.');
    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime()) || endDate < startDate) {
      throw new BadRequestException('Enter a valid leave date range.');
    }
    if (staffId) {
      const staff = await this.prisma.staff.findFirst({ where: { id: staffId, schoolId, deletedAt: null }, select: { id: true } });
      if (!staff) throw new NotFoundException('Staff member not found in this school.');
    }
    if (teacherId) {
      const teacher = await this.prisma.teacher.findFirst({ where: { id: teacherId, schoolId, deletedAt: null }, select: { id: true } });
      if (!teacher) throw new NotFoundException('Teacher not found in this school.');
    }
    return this.prisma.leaveRequest.create({
      data: { schoolId, staffId: staffId || null, teacherId: teacherId || null, type: leaveType, startDate, endDate, reason: dto.reason.trim(), status: 'PENDING' },
    });
  }

  async updateLeaveStatus(
    schoolId: string,
    leaveId: string,
    approvedBy: string,
    dto: { status: 'APPROVED' | 'REJECTED'; remarks?: string },
  ) {
    if (!['APPROVED', 'REJECTED'].includes(dto.status)) throw new BadRequestException('Leave status must be APPROVED or REJECTED.');
    const updated = await this.prisma.leaveRequest.updateMany({
      where: { id: leaveId, schoolId, status: 'PENDING' },
      data: { status: dto.status, approvedBy, remarks: dto.remarks?.trim() || null },
    });
    if (updated.count !== 1) throw new ConflictException('Leave request not found or already reviewed.');
    return this.prisma.leaveRequest.findFirst({ where: { id: leaveId, schoolId } });
  }

  async updateParentCredentials(id: string, schoolId: string, data: any) {
    const parent = await this.prisma.parent.findFirst({
      where: { id, schoolId, deletedAt: null },
      select: { id: true, name: true, email: true, userId: true },
    });
    if (!parent) throw new NotFoundException('Parent record not found');

    const email = String(data?.email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.endsWith('@parent.edu') || /_parent@school\.edu\.pk$/.test(email)) {
      throw new BadRequestException('Enter a real, deliverable parent email address.');
    }
    const password = String(data?.password || '').trim();
    if (password.length < 12) {
      throw new BadRequestException('Parent password must be at least 12 characters.');
    }

    const emailOwner = await this.prisma.user.findFirst({
      where: { email: { equals: email, mode: 'insensitive' } },
      select: { id: true, schoolId: true, role: true },
    });
    if (emailOwner && emailOwner.id !== parent.userId) {
      throw new ConflictException('This email is already assigned to another account.');
    }

    const passwordHash = await bcrypt.hash(password, 12);
    return this.prisma.$transaction(async (tx) => {
      let accountId = parent.userId;
      if (accountId) {
        const account = await tx.user.findFirst({
          where: { id: accountId, schoolId, role: 'PARENT', deletedAt: null },
          select: { id: true, isActive: true },
        });
        if (!account || !account.isActive) {
          throw new ConflictException('The linked parent login account is inactive. Contact support before reactivating it.');
        }
        await tx.user.update({
          where: { id: account.id },
          data: { email, passwordHash, emailVerified: false },
        });
      } else {
        const account = await tx.user.create({
          data: { name: parent.name, email, passwordHash, role: 'PARENT', schoolId, emailVerified: false },
          select: { id: true },
        });
        accountId = account.id;
      }

      await tx.parent.update({
        where: { id: parent.id },
        data: { email, userId: accountId },
      });
      await tx.trustedDevice.deleteMany({ where: { userId: accountId } });
      await tx.loginOtpChallenge.deleteMany({ where: { userId: accountId } });
      await tx.refreshToken.deleteMany({ where: { userId: accountId } });

      return { id: parent.id, name: parent.name, email };
    });
  }

  async deleteParent(id: string, schoolId: string) {
    const parent = await this.prisma.parent.findFirst({
      where: { id, schoolId, deletedAt: null },
      select: { id: true, userId: true },
    });
    if (!parent) {
      throw new NotFoundException('Parent record not found');
    }

    return this.prisma.$transaction(async (tx) => {
      // Unlink student relations
      await tx.studentParent.deleteMany({
        where: { parentId: parent.id },
      });

      // Soft delete parent record
      await tx.parent.update({
        where: { id: parent.id },
        data: { deletedAt: new Date() },
      });

      // Soft delete parent user account if exists
      if (parent.userId) {
        await tx.user.update({
          where: { id: parent.userId },
          data: { isActive: false },
        });
      }

      return { success: true, message: 'Parent record removed successfully' };
    });
  }

  async getStaff(schoolId: string) {
    const [staffMembers, teachers] = await Promise.all([
      this.prisma.staff.findMany({ where: { schoolId, deletedAt: null }, orderBy: { name: 'asc' } }),
      this.prisma.teacher.findMany({ where: { schoolId, deletedAt: null }, orderBy: { name: 'asc' } }),
    ]);
    const teacherRows = teachers.map((t) => ({ id: t.id, employeeNo: t.employeeNo, name: t.name, email: t.email, phone: t.phone, gender: t.gender, designation: 'Teacher', qualification: t.qualification, experience: t.experience, salary: t.salary, isActive: t.isActive, deletedAt: t.deletedAt }));
    return [...staffMembers, ...teacherRows];
  }
}
