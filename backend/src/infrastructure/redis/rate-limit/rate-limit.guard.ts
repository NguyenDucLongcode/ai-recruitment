import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { ThrottlerException } from '@nestjs/throttler';
import { Request } from 'express';
import { RedisService } from '../redis.service';
import { RATE_LIMIT_KEY, RateLimitOptions } from './rate-limit.decorator';

@Injectable()
export class RateLimitGuard implements CanActivate {
  constructor(
    private readonly redis: RedisService,
    private readonly configService: ConfigService,
    private readonly reflector: Reflector,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();

    const override = this.reflector.getAllAndOverride<RateLimitOptions>(
      RATE_LIMIT_KEY,
      [context.getHandler(), context.getClass()],
    );

    const limit =
      override?.limit ??
      (Number(this.configService.get<string>('THROTTLE_LIMIT')) || 100);
    const ttl =
      override?.ttl ??
      (Number(this.configService.get<string>('THROTTLE_TTL')) || 60);

    const ip = request.ip || request.socket.remoteAddress || 'unknown';
    const route = `${request.method}:${request.baseUrl}${request.path}`;
    const key = `rate-limit:${ip}:${route}`;

    const count = await this.redis.incr(key);
    if (count === 1) {
      await this.redis.expire(key, ttl);
    }

    if (count > limit) {
      throw new ThrottlerException();
    }

    return true;
  }
}
