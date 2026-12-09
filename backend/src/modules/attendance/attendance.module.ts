import { Module } from '@nestjs/common';
import { AttendanceService } from './attendance.service';
import { AttendanceController } from './attendance.controller';
import { NotificationModule } from '../notification/notification.module';
import { QrAttendanceService } from './qr-attendance.service';
import { QrAttendanceController } from './qr-attendance.controller';

@Module({
  imports: [NotificationModule],
  controllers: [AttendanceController, QrAttendanceController],
  providers: [AttendanceService, QrAttendanceService],
  exports: [AttendanceService, QrAttendanceService],
})
export class AttendanceModule {}
