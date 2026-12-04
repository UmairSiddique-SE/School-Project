import { Module } from '@nestjs/common';
import { GoogleClassroomController } from './google-classroom.controller';
import { GoogleClassroomService } from './google-classroom.service';

@Module({ controllers: [GoogleClassroomController], providers: [GoogleClassroomService], exports: [GoogleClassroomService] })
export class GoogleClassroomModule {}
