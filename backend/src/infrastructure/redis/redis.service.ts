import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';

/**
 * Service kết nối Redis (ioredis) phục vụ rate limiting, access token blacklist và cache ranking AI.
 */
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

  /** Kiểm tra kết nối Redis khi module khởi tạo. */
  async onModuleInit() {
    await this.ping();
  }

  /** Đóng kết nối Redis an toàn khi ứng dụng tắt. */
  async onModuleDestroy() {
    await this.quit();
  }

  /** Lấy giá trị chuỗi theo key từ Redis. */
  async getValue(key: string): Promise<string | null> {
    return this.get(key);
  }

  /** Lưu giá trị chuỗi vào Redis kèm thời gian hết hạn (TTL tính bằng giây) nếu có. */
  async setValue(key: string, value: string, ttlSeconds?: number): Promise<void> {
    if (ttlSeconds && ttlSeconds > 0) {
      await this.set(key, value, 'EX', ttlSeconds);
    } else {
      await this.set(key, value);
    }
  }

  /** Xóa key khỏi Redis. */
  async delValue(key: string): Promise<number> {
    return this.del(key);
  }
}
