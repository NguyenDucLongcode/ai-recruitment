import { NextRequest, NextResponse } from 'next/server';

const REFRESH_COOKIE = 'refresh_token';

const PROTECTED_PREFIXES = ['/candidate', '/recruiter', '/admin'];

/**
 * Proxy kiểm tra phiên đăng nhập ở tầng Next.js Edge/Server:
 * - Kiến trúc S2 lưu Access Token trong RAM (Zustand), nên proxy KHÔNG thể đọc hay decode role từ access_token nữa.
 * - Proxy chỉ kiểm tra sự tồn tại của httpOnly cookie `refresh_token` để chặn sớm người dùng chưa đăng nhập
 *   truy cập vào các route cần xác thực (/candidate, /recruiter, /admin) và chuyển về /login?redirect=...
 * - Việc kiểm tra đúng vai trò (CANDIDATE / RECRUITER / ADMIN) và điều hướng khi đã đăng nhập mà vào /login, /register
 *   được thực hiện ở tầng Client (trong từng Role Layout và AuthLayout) dựa trên `useAuthStore` sau khi AuthHydrator chạy xong.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasRefreshCookie = Boolean(request.cookies.get(REFRESH_COOKIE)?.value);

  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  // Các route công khai (/, /jobs, /login, /register...) cho qua; nếu đã đăng nhập, Client layout sẽ tự điều hướng về dashboard
  if (!isProtected) {
    return NextResponse.next();
  }

  // Chưa có cookie refresh_token -> chắc chắn chưa có phiên đăng nhập, redirect về /login kèm ?redirect=
  if (!hasRefreshCookie) {
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('redirect', pathname);
    return NextResponse.redirect(loginUrl);
  }

  // Đã có refresh_token -> cho phép render layout; Client AuthHydrator + Role Layout sẽ khôi phục accessToken và kiểm tra đúng role
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico|.*\\..*).*)'],
};
