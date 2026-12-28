import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { CurrentUserPayload } from '../../../common/decorators/current-user.decorator';
import { Role } from '../../../generated/prisma/enums';
import { RedisService } from '../../../infrastructure/redis/redis.service';

export interface JwtPayload {
  sub: string;
  email: string;
  role: Role;
  jti: string;
  exp?: number;
}

/**
 * Chiến lược xác thực Access Token JWT từ header Bearer và kiểm tra danh sách đen (blacklist) trên Redis.
 */
@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly redisService: RedisService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('JWT_ACCESS_SECRET'),
    });
  }

  /** Kiểm tra jti trong Redis blacklist (dùng khi logout); nếu hợp lệ trả thông tin user gắn vào request. */
  async validate(payload: JwtPayload): Promise<CurrentUserPayload> {
    if (payload.jti) {
      // Dùng Redis blacklist giúp vô hiệu hóa access token tức thì mà không cần truy vấn DB mỗi request
      const isBlacklisted = await this.redisService.getValue(
        `blacklist:access:${payload.jti}`,
      );
      if (isBlacklisted) {
        throw new UnauthorizedException('Access token has been revoked');
      }
    }

    return {
      userId: payload.sub,
      email: payload.email,
      role: payload.role,
      jti: payload.jti,
      exp: payload.exp,
    };
  }
}
