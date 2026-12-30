import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { NotificationModule } from '../notification/notification.module';
import { ApplicationController } from './application.controller';
import { ApplicationService } from './services/application.service';

@Module({
  imports: [NotificationModule, AuthModule],
  controllers: [ApplicationController],
  providers: [ApplicationService],
})
export class ApplicationModule {}
