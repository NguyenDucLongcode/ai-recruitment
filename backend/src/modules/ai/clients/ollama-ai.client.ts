import { BadGatewayException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AiClient } from './ai-client.interface';

interface OllamaChatResponse {
  message?: {
    role?: string;
    content?: string;
  };
}

/**
 * Client giao tiếp với Ollama local API (/api/chat) ở chế độ trả JSON và timeout 120s.
 */
@Injectable()
export class OllamaAiClient implements AiClient {
  private readonly baseUrl: string;
  private readonly model: string;
  private readonly timeoutMs = 120_000;

  constructor(private readonly configService: ConfigService) {
    // Ràng buộc cấu hình chỉ dùng Ollama thật, không sử dụng mock
    const provider = this.configService.get<string>('AI_PROVIDER');
    if (provider !== 'ollama') {
      throw new Error(
        `Unsupported AI_PROVIDER "${provider ?? ''}". Only "ollama" is supported.`,
      );
    }

    this.baseUrl =
      this.configService.get<string>('OLLAMA_BASE_URL') ??
      'http://localhost:11434';
    this.model =
      this.configService.get<string>('OLLAMA_MODEL') ?? 'qwen3:4b';
  }

  /** Gửi prompt tới Ollama /api/chat với format: 'json' và AbortController timeout 120s (model 4B trên CPU có thể chậm lần đầu). */
  async chat(prompt: string, systemPrompt?: string): Promise<string> {
    const messages: Array<{ role: 'system' | 'user'; content: string }> = [];
    if (systemPrompt) {
      messages.push({ role: 'system', content: systemPrompt });
    }
    messages.push({ role: 'user', content: prompt });

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: this.model,
          messages,
          stream: false,
          format: 'json',
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errorText = await response.text().catch(() => response.statusText);
        throw new BadGatewayException(
          `AI service unavailable: HTTP ${response.status} ${errorText}`,
        );
      }

      const data = (await response.json()) as OllamaChatResponse;
      const content = data?.message?.content;
      if (!content || typeof content !== 'string') {
        throw new BadGatewayException('AI returned invalid JSON');
      }

      return content;
    } catch (error) {
      if (error instanceof BadGatewayException) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        throw new BadGatewayException(
          'AI service unavailable: request timed out after 120s',
        );
      }
      throw new BadGatewayException(
        `AI service unavailable: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      clearTimeout(timer);
    }
  }
}
