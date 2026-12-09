import { Body, Controller, Get, Post, Put, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { WhatsAppCloudService } from './whatsapp-cloud.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('notifications/whatsapp')
export class WhatsAppController {
  constructor(private readonly whatsapp: WhatsAppCloudService) {}

  @Get('config')
  @Roles('SCHOOL_ADMIN')
  getConfig(@CurrentUser() user: any) {
    return this.whatsapp.getSchoolConfig(user.schoolId);
  }

  @Put('config')
  @Roles('SCHOOL_ADMIN')
  saveConfig(@CurrentUser() user: any, @Body() dto: { phoneNumberId?: string; accessToken?: string; isEnabled: boolean }) {
    return this.whatsapp.setSchoolConfig(user.schoolId, dto);
  }

  @Get('logs')
  @Roles('SCHOOL_ADMIN')
  getLogs(@CurrentUser() user: any) {
    return this.whatsapp.getDeliveryLogs(user.schoolId);
  }

  @Post('send-template')
  @Roles('SCHOOL_ADMIN')
  sendTemplate(@CurrentUser() user: any, @Body() dto: any) {
    return this.whatsapp.sendTemplateMessage({ ...dto, schoolId: user.schoolId });
  }
}
