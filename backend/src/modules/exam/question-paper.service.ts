import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';

const QUESTION_TYPES = new Set(['MCQ', 'SHORT', 'LONG']);
const DIFFICULTIES = new Set(['EASY', 'MEDIUM', 'HARD']);

@Injectable()
export class QuestionPaperService {
  constructor(private readonly prisma: PrismaService) {}

  private async assertClassSubject(schoolId: string, classId: string, subjectId: string) {
    const assignment = await this.prisma.classSubject.findFirst({
      where: {
        classId,
        subjectId,
        class: { schoolId, deletedAt: null },
        subject: { schoolId, deletedAt: null },
      },
      select: { id: true },
    });
    if (!assignment) throw new NotFoundException('Selected subject is not assigned to this class in this school.');
  }

  async addQuestion(schoolId: string, dto: {
    classId: string; subjectId: string; chapter: string; topic?: string;
    type: string; difficulty: string; marks: number; prompt: string;
    options?: string[]; answerKey: string;
  }) {
    if (!dto.classId || !dto.subjectId || !dto.prompt?.trim() || !dto.answerKey?.trim()) {
      throw new BadRequestException('Class, subject, question and answer key are required.');
    }
    const type = String(dto.type || 'SHORT').toUpperCase();
    const difficulty = String(dto.difficulty || 'MEDIUM').toUpperCase();
    const marks = Number(dto.marks);
    if (!QUESTION_TYPES.has(type)) throw new BadRequestException('Invalid question type.');
    if (!DIFFICULTIES.has(difficulty)) throw new BadRequestException('Invalid difficulty level.');
    if (!Number.isInteger(marks) || marks < 1 || marks > 100) throw new BadRequestException('Question marks must be an integer from 1 to 100.');
    const options = Array.isArray(dto.options) ? dto.options.map((item) => String(item).trim()).filter(Boolean) : [];
    if (type === 'MCQ' && options.length < 2) throw new BadRequestException('MCQ questions require at least two options.');
    await this.assertClassSubject(schoolId, dto.classId, dto.subjectId);
    return this.prisma.questionBankItem.create({
      data: {
        schoolId,
        classId: dto.classId,
        subjectId: dto.subjectId,
        chapter: String(dto.chapter || 'General').trim().slice(0, 120),
        topic: dto.topic?.trim().slice(0, 120) || null,
        type,
        difficulty,
        marks,
        prompt: dto.prompt.trim().slice(0, 5000),
        options,
        answerKey: dto.answerKey.trim().slice(0, 2000),
      },
    });
  }

  async listQuestions(schoolId: string, filters: {
    classId?: string; subjectId?: string; chapter?: string; type?: string; difficulty?: string;
  } = {}) {
    if (filters.classId && filters.subjectId) await this.assertClassSubject(schoolId, filters.classId, filters.subjectId);
    return this.prisma.questionBankItem.findMany({
      where: {
        schoolId,
        ...(filters.classId ? { classId: filters.classId } : {}),
        ...(filters.subjectId ? { subjectId: filters.subjectId } : {}),
        ...(filters.chapter ? { chapter: filters.chapter } : {}),
        ...(filters.type ? { type: String(filters.type).toUpperCase() } : {}),
        ...(filters.difficulty ? { difficulty: String(filters.difficulty).toUpperCase() } : {}),
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async generatePaper(schoolId: string, dto: {
    title: string; classId: string; subjectId: string; durationMinutes: number;
    totalMarks: number; instructions?: string; questionIds?: string[];
    randomCount?: number; isPublished?: boolean;
  }) {
    const title = String(dto.title || '').trim();
    const durationMinutes = Number(dto.durationMinutes);
    const totalMarks = Number(dto.totalMarks);
    if (!title || !dto.classId || !dto.subjectId) throw new BadRequestException('Paper title, class and subject are required.');
    if (!Number.isInteger(durationMinutes) || durationMinutes < 5 || durationMinutes > 600) {
      throw new BadRequestException('Paper duration must be between 5 and 600 minutes.');
    }
    if (!Number.isInteger(totalMarks) || totalMarks < 1 || totalMarks > 1000) {
      throw new BadRequestException('Total marks must be between 1 and 1000.');
    }
    await this.assertClassSubject(schoolId, dto.classId, dto.subjectId);

    let selected: any[] = [];
    if (dto.questionIds?.length) {
      const uniqueIds = Array.from(new Set(dto.questionIds));
      if (uniqueIds.length !== dto.questionIds.length) throw new BadRequestException('Duplicate question IDs are not allowed.');
      selected = await this.prisma.questionBankItem.findMany({
        where: { schoolId, classId: dto.classId, subjectId: dto.subjectId, id: { in: uniqueIds } },
      });
      if (selected.length !== uniqueIds.length) throw new BadRequestException('One or more questions do not belong to this school, class and subject.');
    } else {
      const randomCount = Number(dto.randomCount);
      if (!Number.isInteger(randomCount) || randomCount < 1 || randomCount > 100) {
        throw new BadRequestException('Choose between 1 and 100 questions.');
      }
      const pool = await this.prisma.questionBankItem.findMany({
        where: { schoolId, classId: dto.classId, subjectId: dto.subjectId },
      });
      if (pool.length < randomCount) throw new BadRequestException('Not enough questions exist in the selected question bank.');
      selected = [...pool].sort(() => Math.random() - 0.5).slice(0, randomCount);
    }
    if (!selected.length) throw new BadRequestException('At least one question must be selected.');
    const computedMarks = selected.reduce((sum, question) => sum + question.marks, 0);
    if (computedMarks !== totalMarks) {
      throw new BadRequestException(`Selected questions total ${computedMarks} marks, expected ${totalMarks}.`);
    }

    const paper = await this.prisma.questionPaper.create({
      data: {
        schoolId,
        title: title.slice(0, 160),
        classId: dto.classId,
        subjectId: dto.subjectId,
        durationMinutes,
        totalMarks,
        instructions: String(dto.instructions || 'Attempt all questions.').trim().slice(0, 2000),
        questionIds: selected.map((question) => question.id),
        isPublished: false,
      },
    });
    return {
      paper,
      questions: selected.map(({ answerKey: _answerKey, ...question }) => question),
      answerKey: selected.map((question, index) => ({ number: index + 1, questionId: question.id, answerKey: question.answerKey, marks: question.marks })),
    };
  }

  async listPapers(schoolId: string, role: string) {
    return this.prisma.questionPaper.findMany({
      where: { schoolId, isArchived: false, ...(role === 'STUDENT' ? { isPublished: true } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async getPaper(schoolId: string, paperId: string, role: string) {
    const paper = await this.prisma.questionPaper.findFirst({
      where: { id: paperId, schoolId, isArchived: false, ...(role === 'STUDENT' ? { isPublished: true } : {}) },
    });
    if (!paper) throw new NotFoundException('Question paper not found or not published.');
    const foundQuestions = await this.prisma.questionBankItem.findMany({
      where: { schoolId, id: { in: paper.questionIds } },
    });
    if (foundQuestions.length !== paper.questionIds.length) {
      throw new NotFoundException('One or more questions in this paper are no longer available.');
    }
    const questionById = new Map(foundQuestions.map((question) => [question.id, question]));
    const questions = paper.questionIds.map((id) => questionById.get(id)).filter((question): question is NonNullable<typeof question> => Boolean(question));
    return {
      paper,
      questions: questions.map(({ answerKey: _answerKey, ...question }) => question),
      ...(role === 'STUDENT' ? {} : {
        answerKey: questions.map((question, index) => ({ number: index + 1, questionId: question.id, answerKey: question.answerKey, marks: question.marks })),
      }),
    };
  }

  async publishPaper(schoolId: string, paperId: string, published: boolean) {
    const paper = await this.prisma.questionPaper.findFirst({ where: { id: paperId, schoolId, isArchived: false } });
    if (!paper) throw new NotFoundException('Question paper not found.');
    if (published && !paper.questionIds.length) throw new BadRequestException('A paper must contain questions before publishing.');
    if (published) {
      const availableQuestions = await this.prisma.questionBankItem.count({
        where: { schoolId, classId: paper.classId, subjectId: paper.subjectId, id: { in: paper.questionIds } },
      });
      if (availableQuestions !== paper.questionIds.length) {
        throw new BadRequestException('Every question must still exist in this school, class and subject before publishing.');
      }
    }
    return this.prisma.questionPaper.update({ where: { id: paper.id }, data: { isPublished: published } });
  }
}
