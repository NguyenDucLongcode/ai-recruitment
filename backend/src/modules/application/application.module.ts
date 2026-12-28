import { Module } from '@nestjs/common';
import { NotificationModule } from '../notification/notification.module';
import { ApplicationController } from './application.controller';
import { ApplicationService } from './services/application.service';

@Module({
  imports: [NotificationModule],
  controllers: [ApplicationController],
  providers: [ApplicationService],
})
export class ApplicationModule {}
