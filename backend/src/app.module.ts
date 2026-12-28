import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ScheduleModule } from '@nestjs/schedule';
import { appConfig } from './common/configs/app.config';
import { LoggerMiddleware } from './common/middleware/logger.middleware';
import { CaslModule } from './core/security/casl/casl.module';
import { PrismaModule } from './infrastructure/prisma/prisma.module';
import { RateLimitGuard } from './infrastructure/redis/rate-limit/rate-limit.guard';
import { RedisModule } from './infrastructure/redis/redis.module';
import { AdminModule } from './modules/admin/admin.module';
import { AiModule } from './modules/ai/ai.module';
import { ApplicationModule } from './modules/application/application.module';
import { AuthModule } from './modules/auth/auth.module';
import { CandidateModule } from './modules/candidate/candidate.module';
import { CompanyModule } from './modules/company/company.module';
import { JobModule } from './modules/job/job.module';
import { NotificationModule } from './modules/notification/notification.module';
import { MonitoringModule } from './monitoring/monitoring.module';

/**
 * Module gốc của ứng dụng: kết nối hạ tầng (Prisma, Redis, CASL, Schedule) và các module nghiệp vụ.
 */
@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
      load: [appConfig],
      envFilePath: '.env',
    }),
    ScheduleModule.forRoot(),
    PrismaModule,
    RedisModule,
    CaslModule,
    MonitoringModule,
    AuthModule,
    CandidateModule,
    CompanyModule,
    JobModule,
    ApplicationModule,
    NotificationModule,
    AiModule,
    AdminModule,
  ],
  providers: [
    // Áp dụng giới hạn tần suất (rate limit) trên toàn bộ endpoint qua Redis
    {
      provide: APP_GUARD,
      useClass: RateLimitGuard,
    },
  ],
})
export class AppModule implements NestModule {
  /** Gắn middleware ghi log HTTP cho mọi route. */
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(LoggerMiddleware).forRoutes('{*splat}');
  }
}
