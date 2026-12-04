import { Controller, Get, Post, Query, UseGuards, Res, BadRequestException, Param } from '@nestjs/common';
import type { Response } from 'express';
import { GoogleClassroomService } from './google-classroom.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@Controller('integrations/google-classroom')
export class GoogleClassroomController {
  constructor(private readonly service: GoogleClassroomService) {}

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('connect')
  @Roles('SCHOOL_ADMIN', 'TEACHER')
  connect(@CurrentUser() user: any) {
    return { authorizationUrl: this.service.getAuthorizationUrl(user) };
  }

  @Get('callback')
  async callback(@Query('code') code: string, @Query('state') state: string, @Query('error') error: string, @Res() res: Response) {
    if (error) throw new BadRequestException('Google authorization was not completed');
    if (!code || !state) throw new BadRequestException('Google authorization code and state are required');
    const result = await this.service.completeAuthorization(code, state);
    return res.redirect(result.redirectUrl);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('status')
  @Roles('SCHOOL_ADMIN', 'TEACHER')
  status(@CurrentUser() user: any) { return this.service.getConnectionStatus(user); }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('disconnect')
  @Roles('SCHOOL_ADMIN', 'TEACHER')
  disconnect(@CurrentUser() user: any) { return this.service.disconnect(user); }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('courses/provision')
  @Roles('SCHOOL_ADMIN')
  provisionCourses(@CurrentUser() user: any) { return this.service.provisionCourses(user); }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('courses/:sectionId/invite-teachers')
  @Roles('SCHOOL_ADMIN')
  inviteTeachers(@CurrentUser() user: any, @Param('sectionId') sectionId: string) {
    if (!sectionId) throw new BadRequestException('sectionId is required');
    return this.service.inviteSectionTeachers(user, sectionId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Post('courses/:sectionId/enroll-students')
  @Roles('SCHOOL_ADMIN')
  enrollStudents(@CurrentUser() user: any, @Param('sectionId') sectionId: string) {
    if (!sectionId) throw new BadRequestException('sectionId is required');
    return this.service.enrollSectionStudents(user, sectionId);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('overview')
  @Roles('SCHOOL_ADMIN')
  overview(@CurrentUser() user: any) { return this.service.getOverview(user); }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('courses')
  @Roles('SCHOOL_ADMIN', 'TEACHER')
  courses(@CurrentUser() user: any) { return this.service.listCourses(user); }
}
