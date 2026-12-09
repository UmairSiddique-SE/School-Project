import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class QrAttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  private schoolDate(): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Karachi',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  }

  async issueCredential(schoolId: string, studentId: string) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, schoolId, deletedAt: null, isActive: true },
      select: { id: true, name: true, admissionNo: true },
    });
    if (!student) throw new NotFoundException('Active student not found in this school.');
    const rawToken = randomBytes(32).toString('base64url');
    const tokenHash = this.hashToken(rawToken);
    await this.prisma.$transaction(async (tx) => {
      await tx.qrAttendanceCredential.updateMany({
        where: { schoolId, studentId, isActive: true },
        data: { isActive: false, revokedAt: new Date() },
      });
      await tx.qrAttendanceCredential.create({
        data: { schoolId, studentId, tokenHash, isActive: true },
      });
    });
    // The raw token is returned once only; only its hash is persisted.
    return { studentId: student.id, studentName: student.name, admissionNo: student.admissionNo, qrToken: rawToken };
  }

  async revokeCredential(schoolId: string, studentId: string) {
    const result = await this.prisma.qrAttendanceCredential.updateMany({
      where: { schoolId, studentId, isActive: true },
      data: { isActive: false, revokedAt: new Date() },
    });
    return { revoked: true, revokedCount: result.count, studentId };
  }

  async recordScan(
    schoolId: string,
    scannedBy: { id: string; role: string; email?: string },
    dto: { qrToken: string; mode?: 'GATE' | 'CLASSROOM' },
  ) {
    if (!dto.qrToken?.trim()) throw new BadRequestException('QR token is required.');
    const mode = dto.mode || 'CLASSROOM';
    if (!['GATE', 'CLASSROOM'].includes(mode)) throw new BadRequestException('Scan mode must be GATE or CLASSROOM.');
    const tokenHash = this.hashToken(dto.qrToken.trim());
    const credential = await this.prisma.qrAttendanceCredential.findFirst({
      where: { tokenHash, schoolId, isActive: true },
      select: { studentId: true },
    });
    if (!credential) throw new NotFoundException('Invalid or revoked QR credential.');
    const student = await this.prisma.student.findFirst({
      where: { id: credential.studentId, schoolId, deletedAt: null, isActive: true },
      select: { id: true, name: true, admissionNo: true, sectionId: true },
    });
    if (!student) throw new NotFoundException('Student is no longer active in this school.');

    if (scannedBy.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({ where: { schoolId, email: scannedBy.email, deletedAt: null, isActive: true }, select: { id: true } });
      if (!teacher || !student.sectionId) throw new NotFoundException('Teacher is not assigned to a student section.');
      const assigned = await this.prisma.section.findFirst({ where: { id: student.sectionId, teacherId: teacher.id, deletedAt: null, class: { schoolId, deletedAt: null } }, select: { id: true } });
      if (!assigned) throw new NotFoundException('Teacher is not assigned to this student.');
    }

    const scanDate = this.schoolDate();
    const start = new Date(`${scanDate}T00:00:00+05:00`);
    const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
    try {
      return await this.prisma.$transaction(async (tx) => {
        const existing = await tx.qrAttendanceScan.findUnique({
          where: { schoolId_studentId_mode_scanDate: { schoolId, studentId: student.id, mode, scanDate } },
        });
        if (existing) return { duplicate: true, student, scan: existing, attendanceRecorded: false };

        const scan = await tx.qrAttendanceScan.create({
          data: { schoolId, studentId: student.id, scannedBy: scannedBy.id, mode, scanDate },
        });
        const attendance = await tx.attendance.findFirst({
          where: { schoolId, studentId: student.id, date: { gte: start, lt: end } },
          select: { id: true },
        });
        if (!attendance) {
          await tx.attendance.create({
            data: {
              schoolId,
              studentId: student.id,
              sectionId: student.sectionId,
              date: start,
              status: 'PRESENT',
              remarks: `QR ${mode.toLowerCase()} scan`,
            },
          });
        }
        return { duplicate: false, student, scan, attendanceRecorded: !attendance };
      });
    } catch (error: any) {
      if (error?.code === 'P2002') {
        const existing = await this.prisma.qrAttendanceScan.findUnique({
          where: { schoolId_studentId_mode_scanDate: { schoolId, studentId: student.id, mode, scanDate } },
        });
        if (existing) return { duplicate: true, student, scan: existing, attendanceRecorded: false };
      }
      throw error;
    }
  }
}
