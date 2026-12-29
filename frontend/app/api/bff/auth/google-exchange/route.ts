import { AxiosError } from 'axios';
import { NextRequest, NextResponse } from 'next/server';
import { requestBackend } from '@/lib/server/backend-client';
import type { ApiResponse, User } from '@/lib/types/api';

/**
 * Route BFF xử lý Google OAuth callback (/api/bff/auth/google-exchange):
 * - KHÔNG lưu accessToken vào cookie nữa (kiến trúc S2 lưu accessToken trong RAM).
 * - Dùng accessToken tạm từ URL callback gọi Backend GET /auth/me để xác thực và lấy thông tin user.
 * - Trả về { accessToken, user } để Client lưu vào Zustand store; cookie refresh_token đã được
 *   Backend thiết lập trực tiếp qua httpOnly cookie khi redirect callback.
 */
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json()) as { accessToken?: string };
    if (!body?.accessToken) {
      return NextResponse.json(
        {
          statusCode: 400,
          message: 'Thiếu accessToken để thiết lập phiên đăng nhập',
          timestamp: new Date().toISOString(),
          path: request.nextUrl.pathname,
        },
        { status: 400 },
      );
    }

    const meRes = await requestBackend<ApiResponse<User>>('GET', '/auth/me', {
      headers: {
        Authorization: `Bearer ${body.accessToken}`,
      },
    });

    const user = meRes.data?.data;
    if (!user) {
      return NextResponse.json(
        {
          statusCode: 401,
          message: 'Không thể xác thực thông tin người dùng từ Google OAuth',
          timestamp: new Date().toISOString(),
          path: request.nextUrl.pathname,
        },
        { status: 401 },
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        accessToken: body.accessToken,
        user,
      },
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    const axiosErr = error as AxiosError;
    const status = axiosErr.response?.status ?? 400;
    return NextResponse.json(
      {
        statusCode: status,
        message: 'Xác thực Google OAuth thất bại',
        timestamp: new Date().toISOString(),
        path: request.nextUrl.pathname,
      },
      { status },
    );
  }
}
