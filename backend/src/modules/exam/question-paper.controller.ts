import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { QuestionPaperService } from './question-paper.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('exams')
export class QuestionPaperController {
  constructor(private readonly questionPaperService: QuestionPaperService) {}

  @Get('question-bank')
  @Roles('SCHOOL_ADMIN', 'TEACHER')
  listQuestions(@CurrentUser() user: any, @Query() query: any) {
    return this.questionPaperService.listQuestions(user.schoolId, query);
  }

  @Post('question-bank')
  @Roles('SCHOOL_ADMIN', 'TEACHER')
  addQuestion(@CurrentUser() user: any, @Body() dto: any) {
    return this.questionPaperService.addQuestion(user.schoolId, dto);
  }

  @Get('question-papers')
  @Roles('SCHOOL_ADMIN', 'TEACHER', 'STUDENT')
  listPapers(@CurrentUser() user: any) {
    return this.questionPaperService.listPapers(user.schoolId, user.role);
  }

  @Post('question-papers')
  @Roles('SCHOOL_ADMIN', 'TEACHER')
  generatePaper(@CurrentUser() user: any, @Body() dto: any) {
    return this.questionPaperService.generatePaper(user.schoolId, dto);
  }

  @Get('question-papers/:id')
  @Roles('SCHOOL_ADMIN', 'TEACHER', 'STUDENT')
  getPaper(@CurrentUser() user: any, @Param('id') id: string) {
    return this.questionPaperService.getPaper(user.schoolId, id, user.role);
  }

  @Patch('question-papers/:id/publish')
  @Roles('SCHOOL_ADMIN')
  publishPaper(@CurrentUser() user: any, @Param('id') id: string, @Body() dto: { published?: boolean }) {
    return this.questionPaperService.publishPaper(user.schoolId, id, dto?.published !== false);
  }
}
