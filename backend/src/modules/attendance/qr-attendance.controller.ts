import { Body, Controller, Delete, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../../common/guards/jwt-auth.guard';
import { RolesGuard } from '../../common/guards/roles.guard';
import { Roles } from '../../common/decorators/roles.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { QrAttendanceService } from './qr-attendance.service';

@UseGuards(JwtAuthGuard, RolesGuard)
@Controller('attendance/qr')
export class QrAttendanceController {
  constructor(private readonly qrAttendanceService: QrAttendanceService) {}

  @Post('credentials/:studentId')
  @Roles('SCHOOL_ADMIN')
  issueCredential(@CurrentUser() user: any, @Param('studentId') studentId: string) {
    return this.qrAttendanceService.issueCredential(user.schoolId, studentId);
  }

  @Delete('credentials/:studentId')
  @Roles('SCHOOL_ADMIN')
  revokeCredential(@CurrentUser() user: any, @Param('studentId') studentId: string) {
    return this.qrAttendanceService.revokeCredential(user.schoolId, studentId);
  }

  @Post('scan')
  @Roles('SCHOOL_ADMIN', 'TEACHER', 'RECEPTIONIST')
  recordScan(@CurrentUser() user: any, @Body() dto: { qrToken: string; mode?: 'GATE' | 'CLASSROOM' }) {
    return this.qrAttendanceService.recordScan(user.schoolId, user.id, dto);
  }
}
