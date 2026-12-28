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
import { ResetPasswordDto } from '../dto/reset-password.dto';
import { VerifyEmailDto } from '../dto/verify-email.dto';
import { JwtPayload } from '../strategies/jwt.strategy';
import { MailService } from './mail.service';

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

  async blacklistAccessToken(jti: string, ttlSeconds: number): Promise<void> {
    if (ttlSeconds > 0) {
      await this.redisService.setValue(
        `blacklist:access:${jti}`,
        '1',
        ttlSeconds,
      );
    }
  }

  async register(dto: RegisterDto) {
    if (dto.role !== Role.CANDIDATE && dto.role !== Role.RECRUITER) {
      throw new BadRequestException('Role must be CANDIDATE or RECRUITER');
    }

    const existingUser = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (existingUser) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, this.saltRounds);
    const emailVerifyToken = randomUUID();

    const user = await this.prisma.user.create({
      data: {
        email: dto.email,
        passwordHash,
        role: dto.role,
        status: UserStatus.ACTIVE,
        emailVerified: false,
        emailVerifyToken,
      },
      select: {
        id: true,
        email: true,
        role: true,
      },
    });

    await this.mailService.sendVerifyEmail(user.email, emailVerifyToken);

    return user;
  }

  async verifyEmail(dto: VerifyEmailDto) {
    const user = await this.prisma.user.findFirst({
      where: { emailVerifyToken: dto.token },
    });
    if (!user) {
      throw new BadRequestException('Invalid verification token');
    }

    await this.prisma.user.update({
      where: { id: user.id },
      data: {
        emailVerified: true,
        emailVerifyToken: null,
      },
    });

    return { message: 'Email verified successfully' };
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({
      where: { email: dto.email },
    });
    if (!user || !user.passwordHash) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const isPasswordValid = await bcrypt.compare(
      dto.password,
      user.passwordHash,
    );
    if (!isPasswordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.status === UserStatus.LOCKED) {
      throw new ForbiddenException('Account is locked');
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

  async loginWithOAuthUser(user: User) {
    if (user.status === UserStatus.LOCKED) {
      throw new ForbiddenException('Account is locked');
    }

    const [accessToken, refreshToken] = await Promise.all([
      this.signAccessToken(user),
      this.signRefreshToken(user),
    ]);

    return { accessToken, refreshToken };
  }

  async refresh(refreshToken?: string) {
    if (!refreshToken) {
      throw new UnauthorizedException('Missing refresh token');
    }

    try {
      await this.jwtService.verifyAsync<{ sub: number; jti: string }>(
        refreshToken,
        {
          secret: this.configService.getOrThrow<string>('JWT_REFRESH_SECRET'),
        },
      );
    } catch {
      throw new UnauthorizedException('Invalid or expired refresh token');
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
      throw new UnauthorizedException('Refresh token is invalid or revoked');
    }

    if (existingToken.user.status === UserStatus.LOCKED) {
      throw new ForbiddenException('Account is locked');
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
      message: 'If the email exists, a password reset token has been sent',
    };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const user = await this.prisma.user.findFirst({
      where: {
        resetPasswordToken: dto.token,
        resetPasswordExpires: { gt: new Date() },
      },
    });
    if (!user) {
      throw new BadRequestException('Invalid or expired reset token');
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

    return { message: 'Password reset successfully' };
  }

  async changePassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
    });
    if (!user || !user.passwordHash) {
      throw new BadRequestException(
        'Password cannot be changed for this account',
      );
    }

    const isOldPasswordValid = await bcrypt.compare(
      dto.oldPassword,
      user.passwordHash,
    );
    if (!isOldPasswordValid) {
      throw new BadRequestException('Old password is incorrect');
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

    return { message: 'Password changed successfully' };
  }

  async me(userId: number) {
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
      throw new UnauthorizedException('User not found');
    }

    return user;
  }

  async logout(
    userId: number,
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

    return { message: 'Logged out successfully' };
  }
}
