import 'server-only';
import { cookies } from 'next/headers';

export const REFRESH_COOKIE = 'refresh_token';

const REFRESH_MAX_AGE_SECONDS = 7 * 24 * 60 * 60;

/**
 * Cấu hình cookie httpOnly dùng riêng cho Refresh Token phía BFF:
 * - httpOnly: chặn JavaScript phía trình duyệt đọc token (chống XSS)
 * - sameSite: 'lax' hỗ trợ điều hướng OAuth callback
 * - path: '/' để mọi route BFF và proxy.ts đều kiểm tra được sự tồn tại của phiên đăng nhập
 * Lưu ý: Access Token KHÔNG lưu trong cookie nữa mà chỉ giữ trong RAM (Zustand store).
 */
export const COOKIE_OPTIONS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax' as const,
  path: '/',
};

/** Đọc Refresh Token từ httpOnly cookie trên server. */
export async function getRefreshToken(): Promise<string | undefined> {
  const cookieStore = await cookies();
  return cookieStore.get(REFRESH_COOKIE)?.value;
}

/** Lưu Refresh Token (7 ngày) vào httpOnly cookie phía Next.js. */
export async function setRefreshCookie(refreshToken: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(REFRESH_COOKIE, refreshToken, {
    ...COOKIE_OPTIONS,
    maxAge: REFRESH_MAX_AGE_SECONDS,
  });
}

/** Xóa Refresh Token khỏi httpOnly cookie khi đăng xuất hoặc refresh thất bại. */
export async function clearRefreshCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(REFRESH_COOKIE);
}
