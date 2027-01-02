import axios, { AxiosError, type InternalAxiosRequestConfig } from 'axios';
import { useAuthStore } from '@/lib/stores/auth-store';
import type { ApiError, ApiResponse } from '@/lib/types/api';
import { mapFriendlyError } from '@/lib/utils/error';

interface RetryableRequestConfig extends InternalAxiosRequestConfig {
  _retry?: boolean;
}

/**
 * Axios instance dùng phía Client: luôn gọi qua BFF (/api/bff),
 * gửi kèm cookie httpOnly (refresh_token) và tự động đính kèm Access Token từ RAM (Zustand).
 */
export const apiClient = axios.create({
  baseURL: '/api/bff',
  withCredentials: true,
  timeout: 30_000,
});

/**
 * Biến promise dùng chung ở cấp module để đảm bảo tại một thời điểm chỉ có DUY NHẤT
 * 1 request POST /api/bff/auth/refresh được gửi đi khi nhiều API cùng trả về 401 song song.
 * Các request 401 khác sẽ await cùng promise này (hàng đợi - queue) rồi retry đồng loạt.
 */
let refreshPromise: Promise<string> | null = null;

/**
 * Các endpoint auth không kích hoạt cơ chế tự động refresh khi trả về 401
 * để tránh vòng lặp vô hạn hoặc chặn thông báo lỗi đăng nhập sai.
 */
const AUTH_SKIP_REFRESH_PATHS = [
  '/auth/refresh',
  '/auth/login',
  '/auth/register',
  '/auth/google-exchange',
];

function shouldSkipRefresh(url?: string): boolean {
  if (!url) return false;
  return AUTH_SKIP_REFRESH_PATHS.some((path) => url.includes(path));
}

/**
 * Thực hiện làm mới Access Token dùng chung (single-flight):
 * - Gọi thẳng bằng `axios.post` (không qua `apiClient`) để tránh kích hoạt lại interceptor 401.
 * - Thành công: cập nhật `accessToken` mới vào Zustand RAM và trả về token cho hàng đợi.
 * - Thất bại: xóa sạch state user/token trong RAM, dọn cookie refresh_token và chuyển về /login.
 */
async function refreshAccessTokenSingleFlight(): Promise<string> {
  if (!refreshPromise) {
    refreshPromise = axios
      .post<ApiResponse<{ accessToken: string }>>(
        '/api/bff/auth/refresh',
        {},
        { withCredentials: true },
      )
      .then((res) => {
        const newToken = res.data?.data?.accessToken;
        if (!newToken) {
          throw new Error('Không nhận được access token mới');
        }
        useAuthStore.getState().setAccessToken(newToken);
        return newToken;
      })
      .catch(async (err) => {
        // Refresh thất bại (hết hạn hoặc bị thu hồi) -> xóa sạch phiên trong RAM và cookie
        useAuthStore.getState().clearUser();
        await axios
          .post('/api/bff/auth/logout', {}, { withCredentials: true })
          .catch(() => {});

        if (
          typeof window !== 'undefined' &&
          !window.location.pathname.startsWith('/login')
        ) {
          // Module Axios ngoài React tree không dùng được useRouter nên chuyển hướng bằng location.replace về /login
          window.location.replace('/login');
        }
        throw err;
      })
      .finally(() => {
        // Giải phóng lock để các lần hết hạn tiếp theo trong tương lai có thể refresh lại
        refreshPromise = null;
      });
  }

  return refreshPromise;
}

// Request interceptor: đọc Access Token từ RAM (Zustand getState) và gắn vào header Authorization
apiClient.interceptors.request.use((config) => {
  const accessToken = useAuthStore.getState().accessToken;
  if (accessToken) {
    config.headers = config.headers ?? {};
    config.headers.Authorization = `Bearer ${accessToken}`;
  }
  return config;
});

/**
 * Chuẩn hóa thông báo lỗi từ ApiError của backend thành chuỗi thân thiện theo ngôn ngữ hiện tại.
 * Nếu backend trả message dạng mảng (lỗi ValidationPipe), lấy phần tử đầu tiên.
 */
export function getErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as Partial<ApiError> | undefined;
    const statusCode = data?.statusCode ?? error.response?.status;
    const rawMsg = data?.message
      ? Array.isArray(data.message)
        ? data.message[0]
        : data.message
      : error.message;

    return mapFriendlyError(rawMsg, statusCode, error.code);
  }
  if (error instanceof Error) {
    const ext = error as Error & { statusCode?: number };
    return mapFriendlyError(error.message, ext.statusCode);
  }
  return mapFriendlyError();
}

function normalizeError(error: AxiosError<ApiError>) {
  const message = getErrorMessage(error);
  const normalizedError = new Error(message) as Error & {
    statusCode?: number;
    apiError?: ApiError;
  };
  normalizedError.statusCode =
    error.response?.data?.statusCode ?? error.response?.status;
  normalizedError.apiError = error.response?.data;
  return normalizedError;
}

// Response interceptor: xử lý 401 bằng cơ chế queue + single-flight refresh + retry 1 lần
apiClient.interceptors.response.use(
  (response) => response,
  async (error: AxiosError<ApiError>) => {
    const originalRequest = error.config as RetryableRequestConfig | undefined;

    // Nếu là lỗi 401, chưa retry lần nào và không thuộc nhóm endpoint auth ngoại lệ
    if (
      error.response?.status === 401 &&
      originalRequest &&
      !originalRequest._retry &&
      !shouldSkipRefresh(originalRequest.url)
    ) {
      // Đánh dấu _retry = true để nếu retry vẫn trả 401 thì reject ngay, tránh lặp vô hạn
      originalRequest._retry = true;

      try {
        const newAccessToken = await refreshAccessTokenSingleFlight();
        originalRequest.headers = originalRequest.headers ?? {};
        originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
        return await apiClient(originalRequest);
      } catch (refreshError) {
        return Promise.reject(
          axios.isAxiosError(refreshError)
            ? normalizeError(refreshError as AxiosError<ApiError>)
            : refreshError,
        );
      }
    }

    return Promise.reject(normalizeError(error));
  },
);
