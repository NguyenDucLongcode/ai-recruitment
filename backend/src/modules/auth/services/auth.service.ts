import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { randomUUID } from 'crypto';
import type { StringValue } from 'ms';
import { User } from '../../../generated/prisma/client';
import { Role, UserStatus } from '../../../generated/prisma/enums';
import { PrismaService } from '../../../infrastructure/prisma/prisma.service';
import { RedisService } from '../../../infrastructure/redis/redis.service';
import { ChangePasswordDto } from '../dto/change-password.dto';
import { ForgotPasswordDto } from '../dto/forgot-password.dto';
import { LoginDto } from '../dto/login.dto';
import { RegisterDto } from '../dto/register.dto';
import { ResendVerifyEmailDto } from '../dto/resend-verify-email.dto';
import { ResetPasswordDto } from '../dto/reset-password.dto';
import { VerifyEmailDto } from '../dto/verify-email.dto';
import { JwtPayload } from '../strategies/jwt.strategy';
import { MailService } from './mail.service';

/**
 * Service xử lý nghiệp vụ xác thực: đăng ký (mã 6 số), đăng nhập, refresh token rotation, blacklist và mật khẩu.
 */
@Injectable()
export class AuthService {
  private readonly saltRounds = 10;
  private readonly refreshTokenTtlMs = 7 * 24 * 60 * 60 * 1000;
  private readonly resetPasswordTtlMs = 15 * 60 * 1000;

  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
    private readonly configService: ConfigService,
    private readonly mailService: MailService,
    private readonly redisService: RedisService,
  ) {}

  /** Sinh mã xác thực email ngẫu nhiên gồm 6 chữ số. */
  private generateSixDigitCode(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  /** Ký Access Token JWT ngắn hạn (mặc định 15m) kèm jti duy nhất để hỗ trợ blacklist khi logout. */
  async signAccessToken(user: Pick<User, 'id' | 'email' | 'role'>): Promise<string> {
    const accessSecret =
      this.configService.getOrThrow<string>('JWT_ACCESS_SECRET');
    const accessExpires =
      (this.configService.get<string>('JWT_ACCESS_EXPIRES') ??
        '15m') as StringValue;

    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      jti: randomUUID(),
    };

    return this.jwtService.signAsync(payload, {
      secret: accessSecret,
      expiresIn: accessExpires,
    });
  }

  /** Ký Refresh Token JWT dài hạn (7d) và lưu bản ghi vào bảng refresh_tokens để quản lý thu hồi. */
  async signRefreshToken(user: Pick<User, 'id'>): Promise<string> {
    const refreshSecret =
      this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
    const refreshExpires =
      (this.configService.get<string>('JWT_REFRESH_EXPIRES') ??
        '7d') as StringValue;

    const refreshToken = await this.jwtService.signAsync(
      { sub: user.id, jti: randomUUID() },
      {
        secret: refreshSecret,
        expiresIn: refreshExpires,
      },
    );

    await this.prisma.refreshToken.create({
      data: {
        userId: user.id,
        token: refreshToken,
        expiresAt: new Date(Date.now() + this.refreshTokenTtlMs),
        revokedAt: null,
      },
    });

    return refreshToken;
  }

  /** Đưa jti của Access Token vào Redis blacklist với TTL bằng thời gian sống còn lại. */
  async blacklistAccessToken(jti: string, ttlSeconds: number): Promise<void> {
    if (ttlSeconds > 0) {
      await this.redisService.setValue(
        `blacklist:access:${jti}`,
        '1',
        ttlSeconds,
      );
    }
  }

  /**
   * Đăng ký tài khoản mới (chỉ CANDIDATE hoặc RECRUITER), băm mật khẩu bcrypt và gửi mã xác thực 6 số qua email.
   * Ném 400 nếu role không hợp lệ, 409 nếu email đã tồn tại.
   */
  async register(dto: RegisterDto) {
    // Chặn tự đăng ký vai trò ADMIN qua API công khai
    if (dto.role !== Role.CANDIDATE && dto.role !== Role.RECRUITER) {
      throw new BadRequestException('Vai trò phải là CANDIDATE hoặc RECRUITER');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    // Chặn đăng ký trùng email
    if (existingUser) {
      throw new ConflictException('Email đã được đăng ký');
    }

    const passwordHash = await bcrypt.hash(dto.password, this.saltRounds);
    const verifyCode = this.generateSixDigitCode();

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        role: dto.role,
        status: UserStatus.ACTIVE,
        emailVerified: false,
        emailVerifyToken: verifyCode,
      },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    await this.mailService.sendVerifyEmail(user.email, verifyCode);

    return user;
  }

  /** Xác thực email bằng cặp { email, code } 6 chữ số; ném 400 nếu mã không khớp hoặc không hợp lệ. */
  async verifyEmail(dto: VerifyEmailDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (!user || !user.emailVerifyToken || user.emailVerifyToken !== dto.code) {
      throw new BadRequestException('Mã xác thực không đúng hoặc đã hết hạn');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerifyToken: null,
      },
    });

    return { message: 'Xác thực email thành công' };
  }

  /**
   * Gửi lại mã xác thực email 6 số nếu tài khoản tồn tại và chưa xác thực.
   * Luôn trả 200 để không tiết lộ thông tin email có tồn tại trong hệ thống hay không.
   */
  async resendVerifyEmail(dto: ResendVerifyEmailDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (user && !user.emailVerified) {
      const verifyCode = this.generateSixDigitCode();
      await this.prisma.user.update({
        where: { id: user.id },
        data: { emailVerifyToken: verifyCode },
      });
      await this.mailService.sendVerifyEmail(user.email, verifyCode);
    }

    return {
      message:
        'Nếu email tồn tại và chưa xác thực, mã xác nhận mới đã được gửi',
    };
  }

  /**
   * Đăng nhập bằng email/mật khẩu: trả về accessToken, refreshToken và thông tin user.
   * Ném 401 nếu sai thông tin đăng nhập, 403 nếu tài khoản đang bị khóa (LOCKED).
   */
  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Email hoặc mật khẩu không chính xác');
    }

    // Chặn tài khoản đã bị Admin khóa đăng nhập
    if (user.status === UserStatus.LOCKED) {
      throw new ForbiddenException('Tài khoản đã bị khóa');
    }

    const [accessToken, refreshToken] = await Promise.all([
      this.signAccessToken(user),
      this.signRefreshToken(user),
    ]);

    return {
      accessToken,
      refreshToken,
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      },
    };
  }

  /** Cấp cặp token cho người dùng đăng nhập thành công qua Google OAuth2; ném 403 nếu bị khóa. */
  async loginWithOAuthUser(user: User) {
    if (user.status === UserStatus.LOCKED) {
      throw new ForbiddenException('Tài khoản đã bị khóa');
    }

    const [accessToken, refreshToken] = await Promise.all([
      this.signAccessToken(user),
      this.signRefreshToken(user),
    ]);

    return { accessToken, refreshToken };
  }

  /**
   * Làm mới Access Token bằng refresh_token từ cookie theo cơ chế rotation (thu hồi token cũ, cấp token mới).
   * Ném 401 nếu token thiếu, hết hạn hoặc đã bị thu hồi; 403 nếu user bị khóa.
   */
  async refresh(refreshToken?: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Thiếu refresh token');
    }

    try {
      await this.jwtService.verifyAsync<{ sub: string; jti: string }>(
        refreshToken,
        {
          secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
        },
      );
    } catch {
      throw new UnauthorizedException(
        'Refresh token không hợp lệ hoặc đã hết hạn',
      );
    }

    const existingToken = await this.prisma.refreshToken.findUnique({
      where: { token: refreshToken },
      include: { user: true },
    });

    if (
      !existingToken ||
      existingToken.revokedAt !== null ||
      existingToken.expiresAt < new Date()
    ) {
      throw new UnauthorizedException(
        'Refresh token không hợp lệ hoặc đã bị thu hồi',
      );
    }

    if (existingToken.user.status === UserStatus.LOCKED) {
      throw new ForbiddenException('Tài khoản đã bị khóa');
    }

    const refreshSecret =
      this.configService.getOrThrow<string>('JWT_REFRESH_SECRET');
    const refreshExpires =
      (this.configService.get<string>('JWT_REFRESH_EXPIRES') ??
        '7d') as StringValue;

    const newRefreshToken = await this.jwtService.signAsync(
      { sub: existingToken.user.id, jti: randomUUID() },
      {
        secret: refreshSecret,
        expiresIn: refreshExpires,
      },
    );

    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.refreshToken.update({
        where: { id: existingToken.id },
        data: { revokedAt: now },
      }),
      this.prisma.refreshToken.create({
        data: {
          userId: existingToken.user.id,
          token: newRefreshToken,
          expiresAt: new Date(Date.now() + this.refreshTokenTtlMs),
          revokedAt: null,
        },
      }),
    ]);

    const accessToken = await this.signAccessToken(existingToken.user);

    return {
      accessToken,
      refreshToken: newRefreshToken,
    };
  }

  /** Sinh token đặt lại mật khẩu (hiệu lực 15 phút) và gửi email nếu tài khoản tồn tại. */
  async forgotPassword(dto: ForgotPasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });

    if (user) {
      const resetPasswordToken = randomUUID();
      const resetPasswordExpires = new Date(
        Date.now() + this.resetPasswordTtlMs,
      );

      await this.prisma.user.update({
        where: { id: user.id },
        data: {
          resetPasswordToken,
          resetPasswordExpires,
        },
      });

      await this.mailService.sendResetPasswordEmail(
        user.email,
        resetPasswordToken,
      );
    }

    return {
      message: 'Nếu email tồn tại, liên kết đặt lại mật khẩu đã được gửi',
    };
  }

  /** Đặt lại mật khẩu mới bằng reset token và thu hồi toàn bộ refresh token cũ để buộc đăng nhập lại. */
  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.prisma.user.findFirst({
      where: {
        resetPasswordToken: dto.token,
        resetPasswordExpires: { gt: new Date() },
      },
    });
    if (!user) {
      throw new BadRequestException(
        'Mã đặt lại mật khẩu không hợp lệ hoặc đã hết hạn',
      );
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, this.saltRounds);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          resetPasswordToken: null,
          resetPasswordExpires: null,
        },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { message: 'Đặt lại mật khẩu thành công' };
  }

  /** Đổi mật khẩu cho người dùng đang đăng nhập và thu hồi toàn bộ refresh token hiện có. */
  async changePassword(userId: string, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user || !user.passwordHash) {
      throw new BadRequestException(
        'Không thể đổi mật khẩu cho tài khoản này',
      );
    }

    const isOldPasswordValid = await bcrypt.compare(
      dto.oldPassword,
      user.passwordHash,
    );
    if (!isOldPasswordValid) {
      throw new BadRequestException('Mật khẩu hiện tại không chính xác');
    }

    const passwordHash = await bcrypt.hash(dto.newPassword, this.saltRounds);

    await this.prisma.$transaction([
      this.prisma.user.update({
        where: { id: user.id },
        data: { passwordHash },
      }),
      this.prisma.refreshToken.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    return { message: 'Đổi mật khẩu thành công' };
  }

  /** Trả về thông tin cơ bản của người dùng hiện tại (không bao gồm mật khẩu). */
  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      select: {
        id: true,
        email: true,
        role: true,
        status: true,
        emailVerified: true,
        createdAt: true,
      },
    });

    if (!user) {
      throw new UnauthorizedException('Không tìm thấy tài khoản');
    }

    return user;
  }

  /** Đăng xuất: thu hồi refresh_token trong DB và đưa jti của access token vào Redis blacklist. */
  async logout(
    userId: string,
    jti?: string,
    exp?: number,
    refreshToken?: string,
  ) {
    if (refreshToken) {
      await this.prisma.refreshToken.updateMany({
        where: {
          userId,
          token: refreshToken,
          revokedAt: null,
        },
        data: {
          revokedAt: new Date(),
        },
      });
    }

    if (jti) {
      const ttlSeconds = exp
        ? Math.max(1, exp - Math.floor(Date.now() / 1000))
        : 15 * 60;
      await this.blacklistAccessToken(jti, ttlSeconds);
    }

    return { message: 'Đăng xuất thành công' };
  }
}
