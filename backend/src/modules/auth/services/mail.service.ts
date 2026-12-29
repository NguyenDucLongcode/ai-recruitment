import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer, { Transporter } from 'nodemailer';

/**
 * Service gửi email giao dịch qua SMTP (Nodemailer) bằng template tiếng Việt
 * cho xác thực tài khoản (mã 6 số) và đặt lại mật khẩu.
 */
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

    // Khởi tạo Nodemailer transporter dùng STARTTLS (cổng 587)
    this.transporter = nodemailer.createTransport({
      host,
      port,
      secure: false,
      auth: user && pass ? { user, pass } : undefined,
    });
  }

  /** Gửi email tiếng Việt kèm mã xác thực 6 số nổi bật để người dùng nhập tại trang xác thực. */
  async sendVerifyEmail(email: string, code: string): Promise<void> {
    try {
      await this.transporter.sendMail({
        from: this.fromAddress,
        to: email,
        subject: 'Mã xác thực tài khoản AI Recruitment Platform',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
            <h2 style="color: #111827; margin-top: 0;">Chào mừng bạn đến với AI Recruitment Platform</h2>
            <p style="color: #374151; font-size: 15px;">
              Vui lòng nhập mã xác thực 6 chữ số dưới đây vào trang xác thực email để kích hoạt tài khoản của bạn:
            </p>
            <div style="margin: 24px 0; padding: 16px; background-color: #f3f4f6; border-radius: 8px; text-align: center;">
              <span style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #4f46e5;">${code}</span>
            </div>
            <p style="color: #6b7280; font-size: 13px;">
              Nếu bạn không thực hiện đăng ký tài khoản, vui lòng bỏ qua email này.
            </p>
          </div>
        `,
      });
    } catch (error) {
      // Không throw lỗi để tránh làm gián đoạn quá trình đăng ký nếu SMTP tạm thời lỗi
      this.logger.warn(
        `Không thể gửi email xác thực tới ${email}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /** Gửi email tiếng Việt chứa liên kết đặt lại mật khẩu (hiệu lực 15 phút). */
  async sendResetPasswordEmail(email: string, token: string): Promise<void> {
    const resetUrl = `${this.frontendUrl}/reset-password?token=${token}`;
    try {
      await this.transporter.sendMail({
        from: this.fromAddress,
        to: email,
        subject: 'Đặt lại mật khẩu AI Recruitment Platform',
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
            <h2 style="color: #111827; margin-top: 0;">Yêu cầu đặt lại mật khẩu</h2>
            <p style="color: #374151; font-size: 15px;">
              Bạn vừa yêu cầu đặt lại mật khẩu trên AI Recruitment Platform. Nhấn vào nút bên dưới để tiếp tục (có hiệu lực trong 15 phút):
            </p>
            <p style="margin: 24px 0; text-align: center;">
              <a href="${resetUrl}" style="display: inline-block; padding: 12px 24px; background-color: #4f46e5; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold;">
                Đặt lại mật khẩu
              </a>
            </p>
            <p style="color: #6b7280; font-size: 13px;">Hoặc sử dụng mã đặt lại mật khẩu: <strong>${token}</strong></p>
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Không thể gửi email đặt lại mật khẩu tới ${email}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /** Alias giữ tương thích cho hàm gửi email đặt lại mật khẩu. */
  async sendResetPassword(email: string, token: string): Promise<void> {
    return this.sendResetPasswordEmail(email, token);
  }
}
