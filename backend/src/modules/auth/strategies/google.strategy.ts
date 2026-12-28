import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Profile, Strategy, VerifyCallback } from 'passport-google-oauth20';
import { Role, UserStatus } from '../../../generated/prisma/enums';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';

/**
 * Chiến lược đăng nhập qua Google OAuth2: liên kết tài khoản theo googleId/email hoặc tạo mới vai trò CANDIDATE.
 */
@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      clientID: configService.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      clientSecret: configService.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
      callbackURL: configService.getOrThrow<string>('GOOGLE_CALLBACK_URL'),
      scope: ['email', 'profile'],
    });
  }

  /** Xác thực hồ sơ Google trả về; tìm hoặc tạo user CANDIDATE mới nếu chưa tồn tại. */
  async validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
    done: VerifyCallback,
  ): Promise<void> {
    try {
      const email = profile.emails?.[0]?.value;
      const googleId = profile.id;

      // Chặn nếu tài khoản Google không chia sẻ email
      if (!email) {
        return done(
          new UnauthorizedException('Google account did not provide an email'),
          false,
        );
      }

      let user = await this.prisma.user.findUnique({
        where: { googleId },
      });

      if (!user) {
        user = await this.prisma.user.findUnique({
          where: { email },
        });

        if (user) {
          // Liên kết googleId nếu email đã đăng ký từ trước
          user = await this.prisma.user.update({
            where: { id: user.id },
            data: {
              googleId,
              emailVerified: true,
            },
          });
        } else {
          // Tự động tạo tài khoản CANDIDATE đã xác thực email cho lần đăng nhập Google đầu tiên
          user = await this.prisma.user.create({
            data: {
              email,
              googleId,
              passwordHash: null,
              role: Role.CANDIDATE,
              status: UserStatus.ACTIVE,
              emailVerified: true,
            },
          });
        }
      }

      return done(null, user);
    } catch (error) {
      return done(error as Error, false);
    }
  }
}
