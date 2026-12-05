import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { randomUUID } from 'crypto';

export type QuestionType = 'MCQ' | 'SHORT' | 'LONG';
export type DifficultyLevel = 'EASY' | 'MEDIUM' | 'HARD';

export interface BankQuestion {
  id: string;
  schoolId: string;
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
  createdAt: string;
}

export interface QuestionPaperTemplate {
  id: string;
  schoolId: string;
  title: string;
  classId: string;
  subjectId: string;
  durationMinutes: number;
  totalMarks: number;
  instructions: string;
  questionIds: string[];
  isPublished: boolean;
  createdAt: string;
}

@Injectable()
export class QuestionPaperService {
  private bank = new Map<string, BankQuestion>();
  private papers = new Map<string, QuestionPaperTemplate>();

  addQuestion(schoolId: string, dto: Omit<BankQuestion, 'id' | 'schoolId' | 'createdAt'>): BankQuestion {
    if (!dto.prompt?.trim() || !dto.subjectId || !dto.classId || Number(dto.marks) <= 0) {
      throw new BadRequestException('classId, subjectId, prompt, and positive marks are required');
    }
    const q: BankQuestion = {
      ...dto,
      id: randomUUID(),
      schoolId,
      marks: Number(dto.marks),
      createdAt: new Date().toISOString(),
    };
    this.bank.set(q.id, q);
    return q;
  }

  listQuestions(
    schoolId: string,
    filters?: { classId?: string; subjectId?: string; chapter?: string; type?: QuestionType; difficulty?: DifficultyLevel },
  ): BankQuestion[] {
    return Array.from(this.bank.values()).filter((q) => {
      if (q.schoolId !== schoolId) return false;
      if (filters?.classId && q.classId !== filters.classId) return false;
      if (filters?.subjectId && q.subjectId !== filters.subjectId) return false;
      if (filters?.chapter && q.chapter !== filters.chapter) return false;
      if (filters?.type && q.type !== filters.type) return false;
      if (filters?.difficulty && q.difficulty !== filters.difficulty) return false;
      return true;
    });
  }

  generatePaper(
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
    let selected: BankQuestion[] = [];
    if (dto.questionIds?.length) {
      selected = dto.questionIds
        .map((id) => this.bank.get(id))
        .filter((q): q is BankQuestion => Boolean(q && q.schoolId === schoolId));
    } else if (dto.randomCount && dto.randomCount > 0) {
      const pool = this.listQuestions(schoolId, { classId: dto.classId, subjectId: dto.subjectId });
      selected = pool.sort(() => Math.random() - 0.5).slice(0, dto.randomCount);
    }

    const computedMarks = selected.reduce((sum, q) => sum + q.marks, 0);
    if (selected.length === 0) {
      throw new BadRequestException('At least one question must be selected');
    }
    if (computedMarks !== Number(dto.totalMarks)) {
      throw new BadRequestException(`Selected questions total ${computedMarks} marks, expected ${dto.totalMarks}`);
    }

    const paper: QuestionPaperTemplate = {
      id: randomUUID(),
      schoolId,
      title: dto.title.trim(),
      classId: dto.classId,
      subjectId: dto.subjectId,
      durationMinutes: Number(dto.durationMinutes) || 60,
      totalMarks: Number(dto.totalMarks),
      instructions: dto.instructions || 'Attempt all questions.',
      questionIds: selected.map((q) => q.id),
      isPublished: Boolean(dto.isPublished),
      createdAt: new Date().toISOString(),
    };
    this.papers.set(paper.id, paper);
    return {
      paper,
      questions: selected.map(({ answerKey: _ak, ...rest }) => rest),
      answerKey: selected.map((q, idx) => ({ no: idx + 1, questionId: q.id, answerKey: q.answerKey, marks: q.marks })),
    };
  }

  getPaper(schoolId: string, paperId: string, role: string) {
    const paper = this.papers.get(paperId);
    if (!paper || paper.schoolId !== schoolId) {
      throw new NotFoundException('Question paper not found');
    }
    if (role === 'STUDENT' && !paper.isPublished) {
      throw new NotFoundException('Question paper is not published');
    }
    const questions = paper.questionIds
      .map((id) => this.bank.get(id))
      .filter((q): q is BankQuestion => Boolean(q));
    return {
      paper,
      questions: questions.map(({ answerKey: _ak, ...rest }) => rest),
      ...(role !== 'STUDENT'
        ? { answerKey: questions.map((q, idx) => ({ no: idx + 1, questionId: q.id, answerKey: q.answerKey, marks: q.marks })) }
        : {}),
    };
  }
}
