import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024;

@Injectable()
export class CommunicationService {
  constructor(private readonly prisma: PrismaService) {}

  async listStudents(schoolId: string, user: { id: string; email: string; role: string }) {
    if (user.role === 'PARENT') {
      const parent = await this.prisma.parent.findFirst({
        where: { userId: user.id, schoolId, deletedAt: null },
        include: {
          students: {
            where: { student: { deletedAt: null } },
            include: { student: { select: { id: true, name: true, admissionNo: true, sectionId: true } } },
          },
        },
      });
      return (parent?.students || []).map((link) => link.student);
    }
    if (user.role === 'TEACHER') {
      const teacher = await this.prisma.teacher.findFirst({
        where: { email: user.email, schoolId, deletedAt: null, isActive: true },
        select: { id: true },
      });
      if (!teacher) return [];
      return this.prisma.student.findMany({
        where: { schoolId, deletedAt: null, section: { teacherId: teacher.id, deletedAt: null } },
        select: { id: true, name: true, admissionNo: true, sectionId: true },
        orderBy: { name: 'asc' },
        take: 500,
      });
    }
    if (user.role !== 'SCHOOL_ADMIN') throw new ForbiddenException('This role cannot access communication contacts.');
    return this.prisma.student.findMany({
      where: { schoolId, deletedAt: null },
      select: { id: true, name: true, admissionNo: true, sectionId: true },
      orderBy: { name: 'asc' },
      take: 500,
    });
  }

  async createThread(
    schoolId: string,
    user: { id: string; email: string; role: string },
    dto: { studentId: string; subject: string; parentUserId?: string },
  ) {
    if (!dto.studentId || !dto.subject?.trim()) {
      throw new BadRequestException('Student and subject are required.');
    }
    const student = await this.prisma.student.findFirst({
      where: { id: dto.studentId, schoolId, deletedAt: null },
      select: { id: true, sectionId: true },
    });
    if (!student) throw new NotFoundException('Student not found in this school.');

    let parent;
    if (user.role === 'PARENT') {
      parent = await this.prisma.parent.findFirst({
        where: { userId: user.id, schoolId, deletedAt: null, students: { some: { studentId: student.id } } },
        select: { userId: true },
      });
    } else {
      parent = await this.prisma.parent.findFirst({
        where: {
          schoolId,
          deletedAt: null,
          userId: dto.parentUserId || { not: null },
          students: { some: { studentId: student.id } },
        },
        select: { userId: true },
      });
    }
    if (!parent?.userId) throw new ForbiddenException('A linked parent portal account is required for this student.');

    if (!student.sectionId) throw new ForbiddenException('Student must be assigned to a section before communication can start.');
    const section = await this.prisma.section.findFirst({
      where: { id: student.sectionId, deletedAt: null, class: { schoolId, deletedAt: null } },
      select: { teacherId: true },
    });
    if (!section?.teacherId) throw new ForbiddenException('No teacher is assigned to this student section.');
    const teacher = await this.prisma.teacher.findFirst({
      where: { id: section.teacherId, schoolId, deletedAt: null, isActive: true },
      select: { id: true, email: true },
    });
    if (!teacher) throw new ForbiddenException('Assigned teacher account is not active.');
    if (user.role === 'TEACHER' && teacher.email.toLowerCase() !== user.email.toLowerCase()) {
      throw new ForbiddenException('Teachers can only start conversations for students assigned to them.');
    }
    const teacherUser = user.role === 'TEACHER'
      ? { id: user.id }
      : await this.prisma.user.findFirst({
          where: { email: teacher.email, schoolId, role: 'TEACHER', isActive: true, deletedAt: null },
          select: { id: true },
        });
    if (!teacherUser) throw new ForbiddenException('Assigned teacher does not have an active portal account.');

    return this.prisma.communicationThread.create({
      data: {
        schoolId,
        studentId: student.id,
        parentUserId: parent.userId,
        teacherUserId: teacherUser.id,
        subject: dto.subject.trim().slice(0, 160),
      },
    });
  }

  async listThreads(schoolId: string, user: { id: string; role: string }) {
    const where: any = { schoolId };
    if (user.role === 'PARENT') where.parentUserId = user.id;
    else if (user.role === 'TEACHER') where.teacherUserId = user.id;
    else if (user.role !== 'SCHOOL_ADMIN') throw new ForbiddenException('This role cannot access school conversations.');
    return this.prisma.communicationThread.findMany({
      where,
      include: {
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { updatedAt: 'desc' },
    });
  }

  private async assertThreadAccess(schoolId: string, threadId: string, user: { id: string; role: string }) {
    const thread = await this.prisma.communicationThread.findFirst({ where: { id: threadId, schoolId } });
    if (!thread) throw new NotFoundException('Conversation thread not found.');
    if (
      user.role !== 'SCHOOL_ADMIN' &&
      thread.parentUserId !== user.id &&
      thread.teacherUserId !== user.id
    ) {
      throw new ForbiddenException('You do not have access to this conversation.');
    }
    return thread;
  }

  async getMessages(schoolId: string, threadId: string, user: { id: string; role: string }) {
    await this.assertThreadAccess(schoolId, threadId, user);
    return this.prisma.communicationMessage.findMany({
      where: { threadId },
      orderBy: { createdAt: 'asc' },
    });
  }

  async postMessage(
    schoolId: string,
    threadId: string,
    user: { id: string; role: string; name?: string },
    dto: { body: string; attachmentUrl?: string; attachmentSizeBytes?: number; attachmentMimeType?: string },
  ) {
    await this.assertThreadAccess(schoolId, threadId, user);
    const body = String(dto.body || '').trim();
    if (!body && !dto.attachmentUrl) throw new BadRequestException('Message text or an attachment is required.');
    if (body.length > 10000) throw new BadRequestException('Message cannot exceed 10,000 characters.');
    if (dto.attachmentUrl) {
      let attachment: URL;
      try { attachment = new URL(dto.attachmentUrl); } catch { throw new BadRequestException('Invalid attachment URL.'); }
      if (attachment.protocol !== 'https:' || attachment.hostname !== 'res.cloudinary.com' || !attachment.pathname.includes(`/edusphere/schools/${schoolId}/communication/`)) {
        throw new BadRequestException('Attachment must be securely stored in this school’s communication folder.');
      }
      if (!dto.attachmentSizeBytes || dto.attachmentSizeBytes < 1 || dto.attachmentSizeBytes > MAX_ATTACHMENT_BYTES) {
        throw new BadRequestException('Attachment must be between 1 byte and 5 MB.');
      }
      if (!dto.attachmentMimeType || !ALLOWED_MIME_TYPES.has(dto.attachmentMimeType)) {
        throw new BadRequestException('Unsupported attachment type.');
      }
    }
    return this.prisma.$transaction(async (tx) => {
      const message = await tx.communicationMessage.create({
        data: {
          threadId,
          senderId: user.id,
          senderRole: user.role,
          senderName: user.name || user.role,
          body,
          attachmentUrl: dto.attachmentUrl || null,
          attachmentSizeBytes: dto.attachmentUrl ? dto.attachmentSizeBytes : null,
          attachmentMimeType: dto.attachmentUrl ? dto.attachmentMimeType : null,
          isRead: false,
        },
      });
      await tx.communicationThread.update({ where: { id: threadId }, data: { updatedAt: new Date() } });
      return message;
    });
  }

  async markMessageRead(schoolId: string, threadId: string, messageId: string, user: { id: string; role: string }) {
    const thread = await this.assertThreadAccess(schoolId, threadId, user);
    const message = await this.prisma.communicationMessage.findFirst({ where: { id: messageId, threadId } });
    if (!message) throw new NotFoundException('Message not found.');
    if (message.senderId === user.id) return message;
    if (user.role !== 'SCHOOL_ADMIN' && thread.parentUserId !== user.id && thread.teacherUserId !== user.id) {
      throw new ForbiddenException('You cannot mark this message as read.');
    }
    return this.prisma.communicationMessage.update({ where: { id: message.id }, data: { isRead: true } });
  }
}
