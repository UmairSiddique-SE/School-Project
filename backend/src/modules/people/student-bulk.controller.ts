import {
  BadRequestException,
  Body,
  Controller,
  Post,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { PrismaService } from '../database/prisma.service';
import { PeopleService } from './people.service';
import { PlanLimitService } from './plan-limit.service';

type ImportRowError = { row: number; field: string; message: string };
type NormalizedStudentImportRow = {
  [key: string]: any;
  name: string;
  sectionId: string;
  fatherName: string;
  fatherMobile1: string;
  address: string;
  email: string;
  admissionNo: string;
  bFormNumber: string;
  gender: string;
  session: string;
};

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('people/students')
export class StudentBulkController {
  constructor(
    private readonly peopleService: PeopleService,
    private readonly planLimitService: PlanLimitService,
    private readonly prisma: PrismaService,
  ) {}

  private normalizeBForm(value: unknown): string {
    const cleaned = String(value || '').trim().replace(/[^\d-]/g, '');
    const digits = cleaned.replace(/\D/g, '');
    return digits.length === 13
      ? `${digits.slice(0, 5)}-${digits.slice(5, 12)}-${digits.slice(12)}`
      : cleaned;
  }

  private normalizeRow(row: any, index: number, errors: ImportRowError[]): NormalizedStudentImportRow {
    const normalized = {
      ...row,
      name: typeof row?.name === 'string' ? row.name.trim() : '',
      sectionId: typeof row?.sectionId === 'string' ? row.sectionId.trim() : '',
      fatherName: typeof row?.fatherName === 'string' ? row.fatherName.trim() : '',
      fatherMobile1: typeof row?.fatherMobile1 === 'string' ? row.fatherMobile1.trim() : '',
      address: typeof row?.address === 'string' ? row.address.trim() : '',
      email: typeof row?.email === 'string' ? row.email.trim().toLowerCase() : '',
      admissionNo: typeof row?.admissionNo === 'string' ? row.admissionNo.trim() : '',
      bFormNumber: this.normalizeBForm(row?.bFormNumber),
      gender: String(row?.gender || 'MALE').trim().toUpperCase(),
      session: String(row?.session || '').trim(),
    };
    const rowNumber = index + 2;

    if (normalized.name.length < 2 || normalized.name.length > 150) {
      errors.push({ row: rowNumber, field: 'name', message: 'Student name must contain 2–150 characters.' });
    }
    if (!normalized.sectionId) {
      errors.push({ row: rowNumber, field: 'sectionId', message: 'A section is required.' });
    }
    if (!normalized.fatherName) {
      errors.push({ row: rowNumber, field: 'fatherName', message: 'Father/guardian name is required.' });
    }
    if (!normalized.fatherMobile1) {
      errors.push({ row: rowNumber, field: 'fatherMobile1', message: 'Father/guardian mobile is required.' });
    }
    if (!normalized.address) {
      errors.push({ row: rowNumber, field: 'address', message: 'Student address is required.' });
    }
    if (normalized.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized.email)) {
      errors.push({ row: rowNumber, field: 'email', message: 'Enter a valid email address.' });
    }
    if (normalized.gender && !['MALE', 'FEMALE', 'OTHER'].includes(normalized.gender)) {
      errors.push({ row: rowNumber, field: 'gender', message: 'Gender must be MALE, FEMALE or OTHER.' });
    }
    if (row?.bFormNumber && normalized.bFormNumber.replace(/\D/g, '').length !== 13) {
      errors.push({ row: rowNumber, field: 'bFormNumber', message: 'B-Form/CNIC must contain exactly 13 digits.' });
    }
    if (row?.dateOfBirth) {
      const date = new Date(row.dateOfBirth);
      if (Number.isNaN(date.getTime()) || date > new Date()) {
        errors.push({ row: rowNumber, field: 'dateOfBirth', message: 'Date of birth must be a valid past date.' });
      }
    }
    if (normalized.session && !/^\d{4}-\d{4}$/.test(normalized.session)) {
      errors.push({ row: rowNumber, field: 'session', message: 'Session must use YYYY-YYYY format.' });
    }
    if (row?.password && String(row.password).trim().length < 8) {
      errors.push({ row: rowNumber, field: 'password', message: 'Student password must be at least 8 characters.' });
    }
    if (row?.parentPassword && String(row.parentPassword).trim().length < 8) {
      errors.push({ row: rowNumber, field: 'parentPassword', message: 'Parent password must be at least 8 characters.' });
    }
    return normalized;
  }

  private addDuplicateErrors(
    values: string[],
    field: string,
    label: string,
    errors: ImportRowError[],
  ) {
    const seen = new Map<string, number>();
    values.forEach((value, index) => {
      if (!value) return;
      const firstIndex = seen.get(value);
      if (firstIndex !== undefined) {
        errors.push({
          row: index + 2,
          field,
          message: `Duplicate ${label}; it is also used on CSV row ${firstIndex + 2}.`,
        });
      } else {
        seen.set(value, index);
      }
    });
  }

  @Post('import')
  @Roles('SCHOOL_ADMIN')
  async importStudents(@CurrentUser() user: any, @Body() dto: any) {
    const rows: any[] = Array.isArray(dto?.students) ? dto.students : [];
    if (!rows.length) throw new BadRequestException('At least one student record is required');
    if (rows.length > 500) throw new BadRequestException('A maximum of 500 students can be imported at once');

    const errors: ImportRowError[] = [];
    const normalizedRows: NormalizedStudentImportRow[] = rows.map((row: any, index: number) => this.normalizeRow(row, index, errors));
    this.addDuplicateErrors(normalizedRows.map((row) => row.admissionNo), 'admissionNo', 'admission number', errors);
    this.addDuplicateErrors(normalizedRows.map((row) => row.email || (row.admissionNo
      ? `${row.admissionNo.toLowerCase().replace(/[^a-z0-9]/g, '')}@school.edu.pk`
      : '')), 'email', 'email address', errors);
    this.addDuplicateErrors(normalizedRows.map((row) => row.bFormNumber), 'bFormNumber', 'B-Form/CNIC number', errors);

    const sectionIds = [...new Set(normalizedRows.map((row) => row.sectionId).filter(Boolean))];
    const sections = sectionIds.length
      ? await this.prisma.section.findMany({
          where: {
            id: { in: sectionIds },
            deletedAt: null,
            class: { schoolId: user.schoolId, deletedAt: null },
          },
          select: {
            id: true,
            capacity: true,
          },
        })
      : [];
    const sectionById = new Map(sections.map((section) => [section.id, section]));
    const sectionCounts = sectionIds.length
      ? await this.prisma.student.groupBy({
          by: ['sectionId'],
          where: { schoolId: user.schoolId, sectionId: { in: sectionIds }, deletedAt: null },
          _count: { _all: true },
        })
      : [];
    const existingCountBySection = new Map(sectionCounts.map((entry) => [entry.sectionId, entry._count._all] as const));
    const rowsPerSection = new Map<string, number>();
    normalizedRows.forEach((row, index) => {
      const section = sectionById.get(row.sectionId);
      if (!section) {
        errors.push({ row: index + 2, field: 'sectionId', message: 'Selected section does not belong to this school or is archived.' });
        return;
      }
      rowsPerSection.set(row.sectionId, (rowsPerSection.get(row.sectionId) || 0) + 1);
    });
    for (const [sectionId, incoming] of rowsPerSection) {
      const section = sectionById.get(sectionId)!;
      const existing = existingCountBySection.get(sectionId) || 0;
      if (existing + incoming > section.capacity) {
        errors.push({
          row: 0,
          field: 'sectionId',
          message: `Section ${sectionId} has capacity ${section.capacity}, already contains ${existing} students and cannot accept ${incoming} more.`,
        });
      }
    }

    const bForms = [...new Set(normalizedRows.map((row) => row.bFormNumber).filter(Boolean))];
    if (bForms.length) {
      const bFormVariants = [...new Set(bForms.flatMap((value) => [value, value.replace(/\D/g, '')]))];
      const existing = await this.prisma.student.findMany({
        where: { schoolId: user.schoolId, deletedAt: null, bFormNumber: { in: bFormVariants } },
        select: { bFormNumber: true },
      });
      const existingSet = new Set(existing.map((student) => this.normalizeBForm(student.bFormNumber)));
      normalizedRows.forEach((row, index) => {
        if (row.bFormNumber && existingSet.has(row.bFormNumber)) {
          errors.push({ row: index + 2, field: 'bFormNumber', message: 'This B-Form/CNIC is already registered in this school.' });
        }
      });
    }

    const admissionNumbers = [...new Set(normalizedRows.map((row) => row.admissionNo).filter(Boolean))];
    if (admissionNumbers.length) {
      const existing = await this.prisma.student.findMany({
        where: { admissionNo: { in: admissionNumbers } },
        select: { admissionNo: true },
      });
      const existingSet = new Set(existing.map((student) => student.admissionNo));
      normalizedRows.forEach((row, index) => {
        if (row.admissionNo && existingSet.has(row.admissionNo)) {
          errors.push({ row: index + 2, field: 'admissionNo', message: 'This admission number already exists.' });
        }
      });
    }

    const emailsToCheck = [...new Set(normalizedRows.map((row) => {
      if (row.email) return row.email;
      if (row.admissionNo) return `${row.admissionNo.toLowerCase().replace(/[^a-z0-9]/g, '')}@school.edu.pk`;
      return '';
    }).filter(Boolean))];
    if (emailsToCheck.length) {
      const existingUsers = await this.prisma.user.findMany({
        where: { email: { in: emailsToCheck, mode: 'insensitive' } },
        select: { email: true },
      });
      const existingSet = new Set(existingUsers.map((account) => String(account.email || '').toLowerCase()));
      normalizedRows.forEach((row, index) => {
        const email = row.email || (row.admissionNo
          ? `${row.admissionNo.toLowerCase().replace(/[^a-z0-9]/g, '')}@school.edu.pk`
          : '');
        if (email && existingSet.has(email)) {
          errors.push({ row: index + 2, field: 'email', message: 'A user account already uses this email address.' });
        }
      });
    }

    if (errors.length) {
      throw new BadRequestException({
        message: 'CSV validation failed. No students were imported.',
        errors,
      });
    }

    await this.planLimitService.assertStudentCapacity(user.schoolId, normalizedRows.length);

    const created: any[] = [];
    for (let index = 0; index < normalizedRows.length; index++) {
      try {
        created.push(await this.peopleService.createStudent(user.schoolId, normalizedRows[index]));
      } catch (error: any) {
        const responseMessage = error?.response?.message;
        const message = Array.isArray(responseMessage)
          ? responseMessage.join(', ')
          : typeof responseMessage === 'string'
            ? responseMessage
            : error?.message || 'Student could not be imported.';
        return {
          total: normalizedRows.length,
          created: created.length,
          imported: created.length,
          failed: 1,
          notProcessed: normalizedRows.length - index - 1,
          students: created,
          errors: [{ row: index + 2, field: 'record', message: String(message) }],
        };
      }
    }

    return {
      total: normalizedRows.length,
      created: created.length,
      imported: created.length,
      failed: 0,
      notProcessed: 0,
      students: created,
      errors: [],
    };
  }
}
