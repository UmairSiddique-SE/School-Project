import { Module } from '@nestjs/common';
import { ExamService } from './exam.service';
import { ExamController } from './exam.controller';
import { QuestionPaperService } from './question-paper.service';
import { QuestionPaperController } from './question-paper.controller';

@Module({
  controllers: [ExamController, QuestionPaperController],
  providers: [ExamService, QuestionPaperService],
  exports: [ExamService, QuestionPaperService],
})
export class ExamModule {}
