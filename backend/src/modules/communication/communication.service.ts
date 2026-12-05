import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';

export interface ThreadMessage {
  id: string;
  threadId: string;
  senderId: string;
  senderRole: string;
  senderName: string;
  body: string;
  attachmentUrl?: string;
  attachmentSizeBytes?: number;
  attachmentMimeType?: string;
  isRead: boolean;
  createdAt: string;
}

export interface CommunicationThread {
  id: string;
  schoolId: string;
  studentId: string;
  parentUserId: string;
  teacherUserId: string;
  subject: string;
  createdAt: string;
  updatedAt: string;
}

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/png',
  'image/jpeg',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
]);
const MAX_ATTACHMENT_BYTES = 5 * 1024 * 1024; // 5 MB

@Injectable()
export class CommunicationService {
  private threads = new Map<string, CommunicationThread>();
  private messages = new Map<string, ThreadMessage[]>();

  createThread(
    schoolId: string,
    user: { id: string; role: string },
    dto: { studentId: string; parentUserId: string; teacherUserId: string; subject: string },
  ): CommunicationThread {
    if (!dto.studentId || !dto.parentUserId || !dto.teacherUserId || !dto.subject?.trim()) {
      throw new BadRequestException('studentId, parentUserId, teacherUserId, and subject are required');
    }
    if (user.role === 'PARENT' && user.id !== dto.parentUserId) {
      throw new ForbiddenException('Parents can only open threads for their own account');
    }
    if (user.role === 'TEACHER' && user.id !== dto.teacherUserId) {
      throw new ForbiddenException('Teachers can only open threads as themselves');
    }
    const id = randomUUID();
    const now = new Date().toISOString();
    const thread: CommunicationThread = {
      id,
      schoolId,
      studentId: dto.studentId,
      parentUserId: dto.parentUserId,
      teacherUserId: dto.teacherUserId,
      subject: dto.subject.trim(),
      createdAt: now,
      updatedAt: now,
    };
    this.threads.set(id, thread);
    this.messages.set(id, []);
    return thread;
  }

  listThreads(schoolId: string, user: { id: string; role: string }): CommunicationThread[] {
    const all = Array.from(this.threads.values()).filter((t) => t.schoolId === schoolId);
    if (user.role === 'SCHOOL_ADMIN') return all;
    if (user.role === 'PARENT') return all.filter((t) => t.parentUserId === user.id);
    if (user.role === 'TEACHER') return all.filter((t) => t.teacherUserId === user.id);
    return [];
  }

  private assertThreadAccess(schoolId: string, threadId: string, user: { id: string; role: string }): CommunicationThread {
    const thread = this.threads.get(threadId);
    if (!thread || thread.schoolId !== schoolId) {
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

  getMessages(schoolId: string, threadId: string, user: { id: string; role: string }): ThreadMessage[] {
    this.assertThreadAccess(schoolId, threadId, user);
    return this.messages.get(threadId) ?? [];
  }

  postMessage(
    schoolId: string,
    threadId: string,
    user: { id: string; role: string; name?: string },
    dto: { body: string; attachmentUrl?: string; attachmentSizeBytes?: number; attachmentMimeType?: string },
  ): ThreadMessage {
    const thread = this.assertThreadAccess(schoolId, threadId, user);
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
    const msg: ThreadMessage = {
      id: randomUUID(),
      threadId,
      senderId: user.id,
      senderRole: user.role,
      senderName: user.name || user.role,
      body: (dto.body || '').trim(),
      attachmentUrl: dto.attachmentUrl,
      attachmentSizeBytes: dto.attachmentSizeBytes,
      attachmentMimeType: dto.attachmentMimeType,
      isRead: false,
      createdAt: new Date().toISOString(),
    };
    const list = this.messages.get(threadId) ?? [];
    list.push(msg);
    this.messages.set(threadId, list);
    thread.updatedAt = msg.createdAt;
    return msg;
  }

  markMessageRead(schoolId: string, threadId: string, messageId: string, user: { id: string; role: string }): ThreadMessage {
    this.assertThreadAccess(schoolId, threadId, user);
    const list = this.messages.get(threadId) ?? [];
    const msg = list.find((m) => m.id === messageId);
    if (!msg) throw new NotFoundException('Message not found');
    msg.isRead = true;
    return msg;
  }
}
