import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash, randomBytes } from 'crypto';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class QrAttendanceService {
  constructor(private readonly prisma: PrismaService) {}

  private hashToken(rawToken: string): string {
    return createHash('sha256').update(rawToken).digest('hex');
  }

  async issueCredential(schoolId: string, studentId: string) {
    const student = await this.prisma.student.findFirst({
      where: { id: studentId, schoolId, deletedAt: null },
      select: { id: true, name: true, admissionNo: true },
    });
    if (!student) throw new NotFoundException('Student not found in this school');

    const rawToken = randomBytes(24).toString('hex');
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

    return {
      studentId: student.id,
      studentName: student.name,
      admissionNo: student.admissionNo,
      qrToken: rawToken,
    };
  }

  async revokeCredential(schoolId: string, studentId: string) {
    await this.prisma.qrAttendanceCredential.updateMany({
      where: { schoolId, studentId, isActive: true },
      data: { isActive: false, revokedAt: new Date() },
    });
    return { revoked: true, studentId };
  }

  async recordScan(
    schoolId: string,
    scannedBy: string,
    dto: { qrToken: string; mode?: 'GATE' | 'CLASSROOM'; date?: string },
  ) {
    if (!dto.qrToken?.trim()) {
      throw new BadRequestException('QR token is required');
    }
    const tokenHash = this.hashToken(dto.qrToken.trim());
    const cred = await this.prisma.qrAttendanceCredential.findFirst({
      where: { tokenHash, schoolId, isActive: true },
    });
    if (!cred) {
      throw new NotFoundException('Invalid or revoked QR credential');
    }

    const mode = dto.mode || 'CLASSROOM';
    const scanDate = dto.date || new Date().toISOString().slice(0, 10);

    const existing = await this.prisma.qrAttendanceScan.findUnique({
      where: {
        schoolId_studentId_mode_scanDate: {
          schoolId,
          studentId: cred.studentId,
          mode,
          scanDate,
        },
      },
    });
    if (existing) {
      return { duplicate: true, scan: existing };
    }

    const scan = await this.prisma.qrAttendanceScan.create({
      data: {
        schoolId,
        studentId: cred.studentId,
        scannedBy,
        mode,
        scanDate,
      },
    });
    return { duplicate: false, scan };
  }
}
