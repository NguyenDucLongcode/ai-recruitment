import 'server-only';
import { AxiosError, type Method } from 'axios';
import { NextRequest, NextResponse } from 'next/server';
import {
  extractRefreshTokenFromSetCookie,
  requestBackend,
} from '@/lib/server/backend-client';
import {
  clearRefreshCookie,
  getRefreshToken,
  REFRESH_COOKIE,
  setRefreshCookie,
} from '@/lib/server/cookies';

const BINARY_CONTENT_TYPES = [
  'application/pdf',
  'application/octet-stream',
  'application/vnd.openxmlformats-officedocument',
  'image/',
];

function isBinaryContentType(contentType: string): boolean {
  const lower = contentType.toLowerCase();
  return BINARY_CONTENT_TYPES.some((prefix) => lower.includes(prefix));
}

/**
 * Xử lý chuyển tiếp (proxy) mọi HTTP request từ /api/bff/[...path] sang NestJS Backend:
 * - Forward nguyên vẹn header Authorization: Bearer <accessToken> từ Client RAM sang Backend.
 * - Giữ nguyên query string, multipart/form-data stream và response nhị phân (PDF/DOCX/ảnh).
 * - Quản lý httpOnly cookie refresh_token cho các endpoint:
 *   + POST /auth/login: lưu refresh_token vào httpOnly cookie, trả { accessToken, user } về Client.
 *   + POST /auth/refresh: đọc cookie refresh_token gửi sang Backend, lưu cookie mới (rotation), trả { accessToken }.
 *   + POST /auth/logout: forward cookie + Authorization sang Backend và xóa cookie refresh_token phía Next.js.
 * - Lưu ý: GET /auth/google KHÔNG đi qua BFF vì trình duyệt redirect trực tiếp tới Backend.
 */
export async function handleBffRequest(
  request: NextRequest,
  pathSegments: string[],
): Promise<NextResponse> {
  const targetPath = `/${pathSegments.join('/')}`;

  // Forward toàn bộ query params nguyên vẹn
  const params: Record<string, string> = {};
  request.nextUrl.searchParams.forEach((value, key) => {
    params[key] = value;
  });

  const incomingContentType = request.headers.get('content-type') ?? '';
  const forwardHeaders: Record<string, string> = {};

  // Forward nguyên vẹn Authorization header (Bearer accessToken từ Zustand RAM phía Client)
  const authHeader = request.headers.get('authorization');
  if (authHeader) {
    forwardHeaders['Authorization'] = authHeader;
  }

  let body: unknown = undefined;

  if (
    request.method !== 'GET' &&
    request.method !== 'DELETE' &&
    request.method !== 'HEAD'
  ) {
    if (incomingContentType.includes('multipart/form-data')) {
      // Giữ nguyên ArrayBuffer và content-type (kèm boundary) để không làm hỏng file upload
      body = Buffer.from(await request.arrayBuffer());
      forwardHeaders['Content-Type'] = incomingContentType;
    } else if (incomingContentType.includes('application/json')) {
      const text = await request.text();
      if (text) {
        body = JSON.parse(text);
        forwardHeaders['Content-Type'] = 'application/json';
      }
    } else if (incomingContentType) {
      body = Buffer.from(await request.arrayBuffer());
      forwardHeaders['Content-Type'] = incomingContentType;
    }
  }

  // Xử lý đặc biệt cho /auth/refresh: đọc refresh_token từ httpOnly cookie trên Next.js server
  if (targetPath === '/auth/refresh') {
    const refreshToken = await getRefreshToken();
    if (!refreshToken) {
      await clearRefreshCookie();
      return NextResponse.json(
        {
          statusCode: 401,
          message: 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại',
          timestamp: new Date().toISOString(),
          path: request.nextUrl.pathname,
        },
        { status: 401 },
      );
    }
    forwardHeaders['Cookie'] = `${REFRESH_COOKIE}=${encodeURIComponent(refreshToken)}`;
  }

  // Khi gọi /auth/logout, forward thêm refresh_token cookie để backend thu hồi đúng bản ghi DB
  if (targetPath === '/auth/logout') {
    const refreshToken = await getRefreshToken();
    if (refreshToken) {
      forwardHeaders['Cookie'] = `${REFRESH_COOKIE}=${encodeURIComponent(refreshToken)}`;
    }
  }

  try {
    const backendRes = await requestBackend<ArrayBuffer>(
      request.method as Method,
      targetPath,
      {
        data: body,
        params,
        headers: forwardHeaders,
        responseType: 'arraybuffer',
      },
    );

    const resContentType =
      (backendRes.headers['content-type'] as string | undefined) ??
      'application/json';
    const disposition = backendRes.headers['content-disposition'];

    // Nếu backend trả file (có Content-Disposition hoặc content-type nhị phân), stream trực tiếp về client
    if (disposition || isBinaryContentType(resContentType)) {
      const headers = new Headers();
      headers.set('Content-Type', resContentType);
      if (disposition) {
        headers.set('Content-Disposition', String(disposition));
      }
      return new NextResponse(backendRes.data, {
        status: backendRes.status,
        headers,
      });
    }

    const rawText = Buffer.from(backendRes.data).toString('utf8');
    const jsonData = rawText ? JSON.parse(rawText) : null;

    // /auth/login: lưu refresh_token vào httpOnly cookie, trả nguyên { accessToken, user } cho Client lưu RAM
    if (targetPath === '/auth/login' && jsonData?.data?.accessToken) {
      const refreshToken =
        extractRefreshTokenFromSetCookie(backendRes.headers['set-cookie']) ??
        jsonData.data.refreshToken;
      if (refreshToken) {
        await setRefreshCookie(refreshToken);
      }

      return NextResponse.json(
        {
          ...jsonData,
          data: {
            accessToken: jsonData.data.accessToken,
            user: jsonData.data.user,
          },
        },
        { status: backendRes.status },
      );
    }

    // /auth/refresh: cập nhật refresh_token mới (rotation) vào httpOnly cookie, trả { accessToken } cho Client lưu RAM
    if (targetPath === '/auth/refresh' && jsonData?.data?.accessToken) {
      const newRefreshToken =
        extractRefreshTokenFromSetCookie(backendRes.headers['set-cookie']) ??
        jsonData.data.refreshToken;
      if (newRefreshToken) {
        await setRefreshCookie(newRefreshToken);
      }

      return NextResponse.json(
        {
          ...jsonData,
          data: {
            accessToken: jsonData.data.accessToken,
          },
        },
        { status: backendRes.status },
      );
    }

    // /auth/logout: xóa refresh_token cookie phía Next.js
    if (targetPath === '/auth/logout') {
      await clearRefreshCookie();
    }

    return NextResponse.json(jsonData, { status: backendRes.status });
  } catch (error) {
    // Nếu refresh thất bại -> xóa sạch cookie refresh_token để tránh lặp vô hạn
    if (targetPath === '/auth/refresh') {
      await clearRefreshCookie();
    }
    // Nếu logout gặp lỗi (vd token đã hết hạn) vẫn xóa cookie phía Next.js để người dùng đăng nhập lại sạch sẽ
    if (targetPath === '/auth/logout') {
      await clearRefreshCookie();
    }

    const axiosErr = error as AxiosError<ArrayBuffer>;
    if (axiosErr.response) {
      const status = axiosErr.response.status;
      const rawText = axiosErr.response.data
        ? Buffer.from(axiosErr.response.data).toString('utf8')
        : '';
      try {
        const parsed = JSON.parse(rawText);
        return NextResponse.json(parsed, { status });
      } catch {
        return NextResponse.json(
          {
            statusCode: status,
            message: rawText || axiosErr.message,
            timestamp: new Date().toISOString(),
            path: request.nextUrl.pathname,
          },
          { status },
        );
      }
    }

    return NextResponse.json(
      {
        statusCode: 502,
        message: 'Không thể kết nối tới máy chủ Backend',
        timestamp: new Date().toISOString(),
        path: request.nextUrl.pathname,
      },
      { status: 502 },
    );
  }
}
