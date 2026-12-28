import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

@Injectable()
export class RedisService
  extends Redis
  implements OnModuleInit, OnModuleDestroy
{
  constructor(configService: ConfigService) {
    const host = configService.get<string>('REDIS_HOST') ?? 'localhost';
    const port = Number(configService.get<string>('REDIS_PORT')) || 6379;
    const password = configService.get<string>('REDIS_PASSWORD') || undefined;

    super({
      host,
      port,
      password,
    });
  }

  async onModuleInit() {
    await this.ping();
  }

  async onModuleDestroy() {
    await this.quit();
  }

  async getValue(key: string): Promise<string | null> {
    return this.get(key);
  }

  async setValue(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds && ttlSeconds > 0) {
      await this.set(key, value, 'EX', ttlSeconds);
    } else {
      await this.set(key, value);
    }
  }

  async delValue(key: string): Promise<number> {
    return this.del(key);
  }
}
