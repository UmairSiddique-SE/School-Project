import { QuestionPaperService } from './question-paper.service';

describe('QuestionPaperService validation', () => {
  const prisma: any = { classSubject: { findFirst: jest.fn() }, questionBankItem: { findMany: jest.fn(), create: jest.fn() } };
  let service: QuestionPaperService;

  beforeEach(() => {
    jest.clearAllMocks();
    service = new QuestionPaperService(prisma);
  });

  it('rejects invalid question marks before database access', async () => {
    await expect(service.addQuestion('school-1', {
      classId: 'class-1', subjectId: 'subject-1', chapter: '1',
      type: 'SHORT', difficulty: 'EASY', marks: 0, prompt: 'Question',
      answerKey: 'Answer',
    })).rejects.toThrow('marks must be an integer');
    expect(prisma.classSubject.findFirst).not.toHaveBeenCalled();
  });

  it('rejects paper generation when the total marks are invalid', async () => {
    await expect(service.generatePaper('school-1', {
      title: 'Test', classId: 'class-1', subjectId: 'subject-1',
      durationMinutes: 60, totalMarks: 0, randomCount: 5,
    })).rejects.toThrow('Total marks');
    expect(prisma.classSubject.findFirst).not.toHaveBeenCalled();
  });
});
