import {
  Controller, Get, Post, Put, Delete, Patch, Body, Param, Query, UseGuards,
} from '@nestjs/common';
import { SchoolService } from './school.service';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('schools')
export class SchoolController {
  constructor(private readonly schoolService: SchoolService) {}

  @Get('analytics')
  @Roles('SUPER_ADMIN')
  getAnalytics() {
    return this.schoolService.getSuperAdminAnalytics();
  }

  @Get()
  @Roles('SUPER_ADMIN')
  findAll(@Query() query: any) {
    return this.schoolService.findAll(query);
  }

  @Get('my-school/profile')
  @Roles('SCHOOL_ADMIN')
  getMySchoolProfile(@CurrentUser() user: any) {
    return this.schoolService.findOne(user.schoolId);
  }

  @Put('my-school/profile')
  @Roles('SCHOOL_ADMIN')
  updateMySchoolProfile(@CurrentUser() user: any, @Body() dto: any) {
    return this.schoolService.update(user.schoolId, dto, user);
  }

  @Get('my-school/website-preview')
  @Roles('SCHOOL_ADMIN')
  getWebsitePreview(@CurrentUser() user: any) {
    return this.schoolService.getWebsitePreview(user.schoolId);
  }

  @Put('my-school/website')
  @Roles('SCHOOL_ADMIN')
  updateWebsiteCms(
    @CurrentUser() user: any,
    @Body() dto: { mode?: 'draft' | 'publish'; core?: any; config?: any },
  ) {
    return this.schoolService.updateWebsiteCms(user.schoolId, dto, user);
  }

  @Get(':id')
  @Roles('SUPER_ADMIN')
  findOne(@Param('id') id: string) {
    return this.schoolService.findOne(id);
  }

  @Post()
  @Roles('SUPER_ADMIN')
  create(@Body() dto: any, @CurrentUser() user: any) {
    return this.schoolService.create(dto, user);
  }

  @Put(':id')
  @Roles('SUPER_ADMIN')
  update(@Param('id') id: string, @Body() dto: any, @CurrentUser() user: any) {
    return this.schoolService.update(id, dto, user);
  }

  @Patch(':id/suspend')
  @Roles('SUPER_ADMIN')
  suspend(@Param('id') id: string, @Body() dto: any, @CurrentUser() user: any) {
    return this.schoolService.suspend(id, user, dto);
  }

  @Patch(':id/activate')
  @Roles('SUPER_ADMIN')
  activate(@Param('id') id: string, @Body() dto: { reason?: string }, @CurrentUser() user: any) {
    return this.schoolService.activate(id, user, dto.reason);
  }

  @Patch(':id/archive')
  @Roles('SUPER_ADMIN')
  archive(@Param('id') id: string, @Body() dto: { reason?: string }, @CurrentUser() user: any) {
    return this.schoolService.archive(id, user, dto.reason);
  }

  @Patch(':id/extend-expiry')
  @Roles('SUPER_ADMIN')
  extendExpiry(@Param('id') id: string, @Body() dto: { days: number }, @CurrentUser() user: any) {
    return this.schoolService.extendExpiry(id, dto.days, user);
  }

  @Patch(':id/change-plan')
  @Roles('SUPER_ADMIN')
  changePlan(@Param('id') id: string, @Body() dto: { plan: string }, @CurrentUser() user: any) {
    // Price is always resolved server-side from PlatformPlan; never trust a client-supplied amount.
    return this.schoolService.changePlan(id, dto.plan, undefined, user);
  }

  @Patch(':id/expire')
  @Roles('SUPER_ADMIN')
  expire(@Param('id') id: string, @CurrentUser() user: any) {
    return this.schoolService.expire(id, user);
  }

  @Delete(':id')
  @Roles('SUPER_ADMIN')
  remove(@Param('id') id: string, @Body() dto: { reason?: string }, @CurrentUser() user: any) {
    return this.schoolService.remove(id, user, dto.reason);
  }
}
