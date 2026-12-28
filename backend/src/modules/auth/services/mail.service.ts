import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;
  private readonly fromAddress: string;
  private readonly frontendUrl: string;

  constructor(private readonly configService: ConfigService) {
    const host = this.configService.get<string>('SMTP_HOST') ?? 'smtp.gmail.com';
    const port = Number(this.configService.get<string>('SMTP_PORT')) || 587;
    const user = this.configService.get<string>('SMTP_USER');
    const pass = this.configService.get<string>('SMTP_PASS');
    const fromEmail =
      this.configService.get<string>('SMTP_FROM_EMAIL') ?? user ?? '';
    const fromName =
      this.configService.get<string>('SMTP_FROM_NAME') ??
      'AI Recruitment Platform';

    this.fromAddress = `"${fromName}" <${fromEmail}>`;
    this.frontendUrl =
      this.configService.get<string>('FRONTEND_URL') ?? 'http://localhost:3000';

    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: false,
      auth: user && pass ? { user, pass } : undefined,
    });
  }

  async sendVerifyEmail(email: string, token: string): Promise<void> {
    const verifyUrl = `${this.frontendUrl}/verify-email?token=${token}`;
    try {
      await this.transporter.sendMail({
        from: this.fromAddress,
        to: email,
        subject: 'Verify your AI Recruitment account',
        html: `
          <p>Welcome to AI Recruitment Platform!</p>
          <p>Please verify your email address by clicking the link below:</p>
          <p><a href="${verifyUrl}">${verifyUrl}</a></p>
          <p>Or use this verification token: <strong>${token}</strong></p>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send verification email to ${email}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async sendResetPasswordEmail(email: string, token: string): Promise<void> {
    const resetUrl = `${this.frontendUrl}/reset-password?token=${token}`;
    try {
      await this.transporter.sendMail({
        from: this.fromAddress,
        to: email,
        subject: 'Reset your password',
        html: `
          <p>You requested a password reset on AI Recruitment Platform.</p>
          <p>Click the link below to reset your password (valid for 15 minutes):</p>
          <p><a href="${resetUrl}">${resetUrl}</a></p>
          <p>Or use this reset token: <strong>${token}</strong></p>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Failed to send reset password email to ${email}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  async sendResetPassword(email: string, token: string): Promise<void> {
    return this.sendResetPasswordEmail(email, token);
  }
}
