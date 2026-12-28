export const AI_CLIENT = Symbol('AI_CLIENT');

export interface AiClient {
  chat(prompt: string, systemPrompt?: string): Promise<string>;
}
