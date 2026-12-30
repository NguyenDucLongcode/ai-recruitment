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

  /** Ánh xạ trạng thái đơn ứng tuyển sang tiếng Việt để hiển thị trong email và thông báo. */
  private formatStatusVi(status: string): string {
    const map: Record<string, string> = {
      SUBMITTED: 'Đã nộp',
      REVIEWING: 'Đang xem xét',
      SHORTLISTED: 'Vào danh sách ngắn',
      INTERVIEW: 'Phỏng vấn',
      OFFERED: 'Đã đề nghị',
      HIRED: 'Đã tuyển',
      REJECTED: 'Từ chối',
      WITHDRAWN: 'Đã rút đơn',
    };
    return map[status] ?? status;
  }

  /** Định dạng thời gian theo múi giờ Việt Nam (dd/MM/yyyy HH:mm). */
  private formatDateTimeVi(date: Date): string {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(date);
  }

  /**
   * Gửi email thông báo cho ứng viên khi Recruiter cập nhật trạng thái đơn ứng tuyển.
   * Lỗi SMTP chỉ ghi log warning, không làm gián đoạn luồng cập nhật trạng thái.
   */
  async sendApplicationStatusEmail(params: {
    to: string;
    candidateName?: string | null;
    jobTitle: string;
    companyName: string;
    newStatus: string;
    applicationId: string;
    note?: string;
  }): Promise<void> {
    const statusVi = this.formatStatusVi(params.newStatus);
    const detailUrl = `${this.frontendUrl}/candidate/applications/${params.applicationId}`;
    const greeting = params.candidateName
      ? `Xin chào <strong>${params.candidateName}</strong>,`
      : 'Xin chào,';

    try {
      await this.transporter.sendMail({
        from: this.fromAddress,
        to: params.to,
        subject: `[${params.companyName}] Cập nhật trạng thái ứng tuyển: ${params.jobTitle}`,
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
            <h2 style="color: #111827; margin-top: 0;">Cập nhật trạng thái hồ sơ ứng tuyển</h2>
            <p style="color: #374151; font-size: 15px;">${greeting}</p>
            <p style="color: #374151; font-size: 15px;">
              Hồ sơ của bạn cho vị trí <strong>${params.jobTitle}</strong> tại <strong>${params.companyName}</strong>
              vừa được cập nhật sang trạng thái: <strong style="color: #4f46e5;">${statusVi}</strong>.
            </p>
            ${
              params.note
                ? `<p style="color: #4b5563; font-size: 14px; background: #f9fafb; padding: 12px; border-radius: 8px;">Ghi chú: ${params.note}</p>`
                : ''
            }
            <p style="margin: 24px 0; text-align: center;">
              <a href="${detailUrl}" style="display: inline-block; padding: 12px 24px; background-color: #4f46e5; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold;">
                Xem chi tiết hồ sơ ứng tuyển
              </a>
            </p>
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Không thể gửi email cập nhật trạng thái tới ${params.to}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }

  /**
   * Gửi email thông báo lịch phỏng vấn (tạo mới / cập nhật / hủy) tới ứng viên.
   * Nếu địa điểm là URL (Google Meet/Zoom) sẽ hiển thị nút tham gia trực tuyến click được.
   */
  async sendInterviewEmail(params: {
    to: string;
    candidateName?: string | null;
    jobTitle: string;
    companyName: string;
    scheduledAt: Date;
    location?: string | null;
    note?: string | null;
    applicationId: string;
    action: 'created' | 'updated' | 'cancelled';
  }): Promise<void> {
    const timeStr = this.formatDateTimeVi(params.scheduledAt);
    const detailUrl = `${this.frontendUrl}/candidate/applications/${params.applicationId}`;
    const greeting = params.candidateName
      ? `Xin chào <strong>${params.candidateName}</strong>,`
      : 'Xin chào,';

    const subjectMap = {
      created: `[${params.companyName}] Thư mời phỏng vấn: ${params.jobTitle}`,
      updated: `[${params.companyName}] Cập nhật lịch phỏng vấn: ${params.jobTitle}`,
      cancelled: `[${params.companyName}] Thông báo hủy lịch phỏng vấn: ${params.jobTitle}`,
    };

    const headingMap = {
      created: 'Bạn có lịch phỏng vấn mới',
      updated: 'Lịch phỏng vấn của bạn đã được cập nhật',
      cancelled: 'Lịch phỏng vấn đã bị hủy',
    };

    const isUrl =
      params.location && /^https?:\/\//i.test(params.location.trim());
    const locationHtml = params.location
      ? isUrl
        ? `<p style="margin: 8px 0;"><strong>Link tham gia:</strong> <a href="${params.location.trim()}" style="color: #4f46e5;">${params.location.trim()}</a></p>`
        : `<p style="margin: 8px 0;"><strong>Địa điểm:</strong> ${params.location}</p>`
      : '';

    try {
      await this.transporter.sendMail({
        from: this.fromAddress,
        to: params.to,
        subject: subjectMap[params.action],
        html: `
          <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; padding: 24px; border: 1px solid #e5e7eb; border-radius: 12px;">
            <h2 style="color: #111827; margin-top: 0;">${headingMap[params.action]}</h2>
            <p style="color: #374151; font-size: 15px;">${greeting}</p>
            <p style="color: #374151; font-size: 15px;">
              Thông tin phỏng vấn cho vị trí <strong>${params.jobTitle}</strong> tại <strong>${params.companyName}</strong>:
            </p>
            <div style="background: #f9fafb; padding: 16px; border-radius: 8px; font-size: 14px; color: #374151;">
              <p style="margin: 8px 0;"><strong>Thời gian:</strong> ${timeStr}</p>
              ${locationHtml}
              ${params.note ? `<p style="margin: 8px 0;"><strong>Ghi chú:</strong> ${params.note}</p>` : ''}
            </div>
            <p style="margin: 24px 0; text-align: center;">
              <a href="${detailUrl}" style="display: inline-block; padding: 12px 24px; background-color: #4f46e5; color: #ffffff; text-decoration: none; border-radius: 8px; font-weight: bold;">
                Xem chi tiết trên hệ thống
              </a>
            </p>
          </div>
        `,
      });
    } catch (error) {
      this.logger.warn(
        `Không thể gửi email lịch phỏng vấn tới ${params.to}: ${
          error instanceof Error ? error.message : String(error)
        }`,
      );
    }
  }
}
