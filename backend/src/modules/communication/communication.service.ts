import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

@Injectable()
export class CommunicationService {
  constructor(private readonly prisma: PrismaService) {}

  async createThread(
    schoolId: string,
    user: { id: string; role: string },
    dto: { studentId: string; parentUserId: string; teacherUserId: string; subject: string },
  ) {
    if (!dto.studentId || !dto.parentUserId || !dto.teacherUserId || !dto.subject?.trim()) {
      throw new BadRequestException('studentId, parentUserId, teacherUserId, and subject are required');
    }
    if (user.role === 'PARENT' && user.id !== dto.parentUserId) {
      throw new ForbiddenException('Parents can only open threads for their own account');
    }
    if (user.role === 'TEACHER' && user.id !== dto.teacherUserId) {
      throw new ForbiddenException('Teachers can only open threads as themselves');
    }
    return this.prisma.communicationThread.create({
      data: {
        schoolId,
        studentId: dto.studentId,
        parentUserId: dto.parentUserId,
        teacherUserId: dto.teacherUserId,
        subject: dto.subject.trim(),
      },
    });
  }

  async listThreads(schoolId: string, user: { id: string; role: string }) {
    const where: any = { schoolId };
    if (user.role === 'PARENT') where.parentUserId = user.id;
    else if (user.role === 'TEACHER') where.teacherUserId = user.id;
    else if (user.role !== 'SCHOOL_ADMIN') return [];

    return this.prisma.communicationThread.findMany({
      where,
      orderBy: { updatedAt: 'desc' },
    });
  }

  private async assertThreadAccess(schoolId: string, threadId: string, user: { id: string; role: string }) {
    const thread = await this.prisma.communicationThread.findFirst({
      where: { id: threadId, schoolId },
    });
    if (!thread) {
      throw new NotFoundException('Conversation thread not found');
    }
    if (
      user.role !== 'SCHOOL_ADMIN' &&
      thread.parentUserId !== user.id &&
      thread.teacherUserId !== user.id
    ) {
      throw new ForbiddenException('You do not have access to this conversation');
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
    if (!dto.body?.trim() && !dto.attachmentUrl) {
      throw new BadRequestException('Message body or attachment is required');
    }
    if (dto.attachmentUrl) {
      if (dto.attachmentSizeBytes && dto.attachmentSizeBytes > MAX_ATTACHMENT_BYTES) {
        throw new BadRequestException('Attachment exceeds 5MB limit');
      }
      if (dto.attachmentMimeType && !ALLOWED_MIME_TYPES.has(dto.attachmentMimeType)) {
        throw new BadRequestException('Unsupported attachment type');
      }
    }

    return this.prisma.$transaction(async (tx) => {
      const msg = await tx.communicationMessage.create({
        data: {
          threadId,
          senderId: user.id,
          senderRole: user.role,
          senderName: user.name || user.role,
          body: (dto.body || '').trim(),
          attachmentUrl: dto.attachmentUrl,
          attachmentSizeBytes: dto.attachmentSizeBytes,
          attachmentMimeType: dto.attachmentMimeType,
          isRead: false,
        },
      });
      await tx.communicationThread.update({
        where: { id: threadId },
        data: { updatedAt: new Date() },
      });
      return msg;
    });
  }

  async markMessageRead(schoolId: string, threadId: string, messageId: string, user: { id: string; role: string }) {
    await this.assertThreadAccess(schoolId, threadId, user);
    const msg = await this.prisma.communicationMessage.findFirst({
      where: { id: messageId, threadId },
    });
    if (!msg) throw new NotFoundException('Message not found');
    return this.prisma.communicationMessage.update({
      where: { id: msg.id },
      data: { isRead: true },
    });
  }
}
