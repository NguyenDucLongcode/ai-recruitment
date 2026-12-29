import 'server-only';
import axios, {
  type AxiosRequestConfig,
  type AxiosResponse,
  type Method,
} from 'axios';
import { REFRESH_COOKIE } from '@/lib/server/cookies';

/**
 * Axios instance phía server (BFF) gọi trực tiếp sang NestJS Backend.
 * Timeout 120s để đáp ứng các tác vụ AI (Ollama) có thời gian xử lý lâu.
 */
export const backendAxios = axios.create({
  baseURL: process.env.BACKEND_URL ?? 'http://localhost:8080/api',
  timeout: 120_000,
});

export interface BackendRequestOptions {
  data?: unknown;
  params?: Record<string, string>;
  headers?: Record<string, string>;
  responseType?: AxiosRequestConfig['responseType'];
}

/**
 * Trích xuất giá trị refresh_token từ header Set-Cookie của NestJS Backend.
 * Backend đặt refresh_token qua httpOnly cookie nên BFF cần đọc lại để lưu vào cookie Next.js.
 */
export function extractRefreshTokenFromSetCookie(
  setCookieHeaders?: string | string[],
): string | undefined {
  if (!setCookieHeaders) return undefined;
  const list = Array.isArray(setCookieHeaders)
    ? setCookieHeaders
    : [setCookieHeaders];

  for (const header of list) {
    const firstPart = header.split(';')[0];
    const eqIndex = firstPart.indexOf('=');
    if (eqIndex > 0) {
      const name = firstPart.slice(0, eqIndex).trim();
      const value = firstPart.slice(eqIndex + 1).trim();
      if (name === REFRESH_COOKIE) {
        return decodeURIComponent(value);
      }
    }
  }
  return undefined;
}

/**
 * Gọi API tới NestJS Backend từ BFF:
 * - BFF KHÔNG tự giữ access_token trong cookie nữa; header Authorization: Bearer <token>
 *   do Client (apiClient interceptor) gửi lên và được forward nguyên vẹn sang Backend.
 * - Khi Backend trả 401, BFF trả nguyên lỗi 401 về Client để interceptor phía Client thực hiện
 *   cơ chế queue + gọi POST /api/bff/auth/refresh 1 lần duy nhất rồi retry.
 */
export async function requestBackend<T = unknown>(
  method: Method,
  url: string,
  options: BackendRequestOptions = {},
): Promise<AxiosResponse<T>> {
  const {
    data,
    params,
    headers = {},
    responseType = 'json',
  } = options;

  return backendAxios.request<T>({
    method,
    url,
    data,
    params,
    headers,
    responseType,
  });
}
