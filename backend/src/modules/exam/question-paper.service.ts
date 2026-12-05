import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

export type QuestionType = 'MCQ' | 'SHORT' | 'LONG';
export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';

@Injectable()
export class QuestionPaperService {
  constructor(private readonly prisma: PrismaService) {}

  async addQuestion(
    schoolId: string,
    dto: {
      classId: string;
      subjectId: string;
      chapter: string;
      topic?: string;
      type: QuestionType;
      difficulty: DifficultyLevel;
      marks: number;
      prompt: string;
      options?: string[];
      answerKey: string;
    },
  ) {
    if (!dto.prompt?.trim() || !dto.subjectId || !dto.classId || Number(dto.marks) <= 0) {
      throw new BadRequestException('classId, subjectId, prompt, and positive marks are required');
    }
    return this.prisma.questionBankItem.create({
      data: {
        schoolId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        chapter: dto.chapter || 'General',
        topic: dto.topic,
        type: dto.type || 'SHORT',
        difficulty: dto.difficulty || 'MEDIUM',
        marks: Number(dto.marks),
        prompt: dto.prompt.trim(),
        options: dto.options ?? [],
        answerKey: dto.answerKey || '',
      },
    });
  }

  async listQuestions(
    schoolId: string,
    filters?: { classId?: string; subjectId?: string; chapter?: string; type?: QuestionType; difficulty?: DifficultyLevel },
  ) {
    return this.prisma.questionBankItem.findMany({
      where: {
        schoolId,
        ...(filters?.classId ? { classId: filters.classId } : {}),
        ...(filters?.subjectId ? { subjectId: filters.subjectId } : {}),
        ...(filters?.chapter ? { chapter: filters.chapter } : {}),
        ...(filters?.type ? { type: filters.type } : {}),
        ...(filters?.difficulty ? { difficulty: filters.difficulty } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async generatePaper(
    schoolId: string,
    dto: {
      title: string;
      classId: string;
      subjectId: string;
      durationMinutes: number;
      totalMarks: number;
      instructions?: string;
      questionIds?: string[];
      randomCount?: number;
      isPublished?: boolean;
    },
  ) {
    let selected: Awaited<ReturnType<typeof this.prisma.questionBankItem.findMany>> = [];
    if (dto.questionIds?.length) {
      selected = await this.prisma.questionBankItem.findMany({
        where: { schoolId, id: { in: dto.questionIds } },
      });
    } else if (dto.randomCount && dto.randomCount > 0) {
      const pool = await this.listQuestions(schoolId, { classId: dto.classId, subjectId: dto.subjectId });
      selected = pool.sort(() => Math.random() - 0.5).slice(0, dto.randomCount);
    }

    const computedMarks = selected.reduce((sum, q) => sum + q.marks, 0);
    if (selected.length === 0) {
      throw new BadRequestException('At least one question must be selected');
    }
    if (computedMarks !== Number(dto.totalMarks)) {
      throw new BadRequestException(`Selected questions total ${computedMarks} marks, expected ${dto.totalMarks}`);
    }

    const paper = await this.prisma.questionPaper.create({
      data: {
        schoolId,
        title: dto.title.trim(),
        classId: dto.classId,
        subjectId: dto.subjectId,
        durationMinutes: Number(dto.durationMinutes) || 60,
        totalMarks: Number(dto.totalMarks),
        instructions: dto.instructions || 'Attempt all questions.',
        questionIds: selected.map((q) => q.id),
        isPublished: Boolean(dto.isPublished),
      },
    });

    return {
      paper,
      questions: selected.map(({ answerKey: _ak, ...rest }) => rest),
      answerKey: selected.map((q, idx) => ({ no: idx + 1, questionId: q.id, answerKey: q.answerKey, marks: q.marks })),
    };
  }

  async getPaper(schoolId: string, paperId: string, role: string) {
    const paper = await this.prisma.questionPaper.findFirst({
      where: { id: paperId, schoolId },
    });
    if (!paper) {
      throw new NotFoundException('Question paper not found');
    }
    if (role === 'STUDENT' && !paper.isPublished) {
      throw new NotFoundException('Question paper is not published');
    }
    const questions = await this.prisma.questionBankItem.findMany({
      where: { schoolId, id: { in: paper.questionIds } },
    });
    return {
      paper,
      questions: questions.map(({ answerKey: _ak, ...rest }) => rest),
      ...(role !== 'STUDENT'
        ? { answerKey: questions.map((q, idx) => ({ no: idx + 1, questionId: q.id, answerKey: q.answerKey, marks: q.marks })) }
        : {}),
    };
  }
}
