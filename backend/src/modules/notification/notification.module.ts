import { Module } from '@nestjs/common';
import { NotificationController } from './notification.controller';
import { NotificationService } from './notification.service';
import { WhatsAppCloudService } from './whatsapp-cloud.service';
import { WhatsAppController } from './whatsapp.controller';

@Module({
  controllers: [NotificationController, WhatsAppController],
  providers: [NotificationService, WhatsAppCloudService],
  exports: [NotificationService, WhatsAppCloudService],
})
export class NotificationModule {}
