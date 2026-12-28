import { Module } from '@nestjs/common';
import { CandidateController } from './candidate.controller';
import { CandidateService } from './services/candidate.service';

@Module({
  controllers: [CandidateController],
  providers: [CandidateService],
})
export class CandidateModule {}
