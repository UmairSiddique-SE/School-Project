import { MiddlewareConsumer, Module, NestModule, RequestMethod } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AppController } from './app.controller';
import { AppService } from './app.service';
import { APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DatabaseModule } from './modules/database/database.module';
import { AuthModule } from './modules/auth/auth.module';
import { SchoolModule } from './modules/school/school.module';
import { ClassModule } from './modules/class/class.module';
import { PeopleModule } from './modules/people/people.module';
import { AttendanceModule } from './modules/attendance/attendance.module';
import { FinanceModule } from './modules/finance/finance.module';
import { ExamModule } from './modules/exam/exam.module';
import { MailModule } from './modules/mail/mail.module';
import { AdminModule } from './modules/admin/admin.module';
import { SchoolRequestModule } from './modules/school-request/school-request.module';
import { PublicModule } from './modules/public/public.module';
import { BuildingModule } from './modules/building/building.module';
import { NotificationModule } from './modules/notification/notification.module';
import { MediaModule } from './modules/media/media.module';
import { GatePassModule } from './modules/gate-pass/gate-pass.module';
import { GoogleClassroomModule } from './modules/google-classroom/google-classroom.module';
import { CommunicationModule } from './modules/communication/communication.module';
import { StudentAccountInterceptor } from './common/interceptors/student-account-interceptor';
import { validateConfig } from './config/env.config';
import { TenantMiddleware } from './common/middleware/tenant.middleware';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateConfig }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 100 }]),
    DatabaseModule,
    AuthModule,
    SchoolModule,
    ClassModule,
    PeopleModule,
    AttendanceModule,
    FinanceModule,
    ExamModule,
    MailModule,
    AdminModule,
    SchoolRequestModule,
    PublicModule,
    BuildingModule,
    NotificationModule,
    MediaModule,
    GatePassModule,
    GoogleClassroomModule,
    CommunicationModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    TenantMiddleware,
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_INTERCEPTOR, useClass: StudentAccountInterceptor },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer
      .apply(TenantMiddleware)
      .forRoutes({ path: '{*splat}', method: RequestMethod.ALL });
  }
}
