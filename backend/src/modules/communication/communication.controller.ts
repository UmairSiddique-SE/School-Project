import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { CommunicationService } from './communication.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('communication')
export class CommunicationController {
  constructor(private readonly communicationService: CommunicationService) {}

  @Get('threads')
  @Roles('SCHOOL_ADMIN', 'TEACHER', 'PARENT')
  listThreads(@CurrentUser() user: any) {
    return this.communicationService.listThreads(user.schoolId, user);
  }

  @Post('threads')
  @Roles('SCHOOL_ADMIN', 'TEACHER', 'PARENT')
  createThread(
    @CurrentUser() user: any,
    @Body() dto: { studentId: string; parentUserId: string; teacherUserId: string; subject: string },
  ) {
    return this.communicationService.createThread(user.schoolId, user, dto);
  }

  @Get('threads/:threadId/messages')
  @Roles('SCHOOL_ADMIN', 'TEACHER', 'PARENT')
  getMessages(@CurrentUser() user: any, @Param('threadId') threadId: string) {
    return this.communicationService.getMessages(user.schoolId, threadId, user);
  }

  @Post('threads/:threadId/messages')
  @Roles('SCHOOL_ADMIN', 'TEACHER', 'PARENT')
  postMessage(
    @CurrentUser() user: any,
    @Param('threadId') threadId: string,
    @Body() dto: { body: string; attachmentUrl?: string; attachmentSizeBytes?: number; attachmentMimeType?: string },
  ) {
    return this.communicationService.postMessage(user.schoolId, threadId, user, dto);
  }

  @Patch('threads/:threadId/messages/:messageId/read')
  @Roles('SCHOOL_ADMIN', 'TEACHER', 'PARENT')
  markRead(
    @CurrentUser() user: any,
    @Param('threadId') threadId: string,
    @Param('messageId') messageId: string,
  ) {
    return this.communicationService.markMessageRead(user.schoolId, threadId, messageId, user);
  }
}
