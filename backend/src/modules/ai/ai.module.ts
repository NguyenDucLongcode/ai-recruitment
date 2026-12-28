import { Module } from '@nestjs/common';
import { AiController } from './ai.controller';
import { AI_CLIENT } from './clients/ai-client.interface';
import { OllamaAiClient } from './clients/ollama-ai.client';
import { AiService } from './services/ai.service';

@Module({
  controllers: [AiController],
  providers: [
    {
      provide: AI_CLIENT,
      useClass: OllamaAiClient,
    },
    AiService,
  ],
  exports: [AiService],
})
export class AiModule {}
