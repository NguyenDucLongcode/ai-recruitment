'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import axios from 'axios';
import { useTranslations } from 'next-intl';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { apiClient, getErrorMessage } from '@/lib/client/api-client';
import { queryKeys } from '@/lib/client/query-keys';
import { useAuthStore } from '@/lib/stores/auth-store';
import type { ApiResponse, Role, User } from '@/lib/types/api';
import type {
  ChangePasswordFormValues,
  ForgotPasswordFormValues,
  LoginFormValues,
  RegisterFormValues,
  ResetPasswordFormValues,
  VerifyEmailFormValues,
} from '@/lib/validators/auth.schema';

export const ROLE_DASHBOARD_PATH: Record<Role, string> = {
  CANDIDATE: '/candidate',
  RECRUITER: '/recruiter',
  ADMIN: '/admin',
};

/**
 * Lấy thông tin user hiện tại từ BFF (/api/bff/auth/me).
 * Chỉ tự động chạy khi trong RAM đã có accessToken (hoặc sau khi AuthHydrator refresh xong).
 */
export function useMe() {
  const accessToken = useAuthStore((s) => s.accessToken);

  return useQuery({
    queryKey: queryKeys.auth.me,
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<User>>('/auth/me');
      return res.data.data;
    },
    enabled: Boolean(accessToken),
    retry: false,
    staleTime: 5 * 60_000,
  });
}

/**
 * Làm mới Access Token bằng httpOnly cookie refresh_token qua BFF (/api/bff/auth/refresh).
 * Trả về accessToken mới và lưu vào Zustand RAM.
 */
export function useRefresh() {
  const setAccessToken = useAuthStore((s) => s.setAccessToken);

  return useMutation({
    mutationFn: async () => {
      const res = await axios.post<ApiResponse<{ accessToken: string }>>(
        '/api/bff/auth/refresh',
        {},
        { withCredentials: true },
      );
      return res.data.data.accessToken;
    },
    onSuccess: (accessToken) => {
      setAccessToken(accessToken);
    },
  });
}

/**
 * Đăng nhập qua BFF:
 * - BFF lưu refresh_token vào httpOnly cookie và trả { accessToken, user } về Client.
 * - Client lưu accessToken + user vào Zustand RAM (không lưu localStorage/cookie).
 * - Invalidate auth.me và chuyển trang theo ?redirect= hoặc dashboard của role.
 */
export function useLogin(redirectTo?: string | null) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useTranslations('auth');
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const setUser = useAuthStore((s) => s.setUser);
  const setHydrated = useAuthStore((s) => s.setHydrated);

  return useMutation({
    mutationFn: async (values: LoginFormValues) => {
      const res = await apiClient.post<
        ApiResponse<{ accessToken: string; user: User }>
      >('/auth/login', values);
      return res.data.data;
    },
    onSuccess: ({ accessToken, user }) => {
      setAccessToken(accessToken);
      setUser(user);
      setHydrated(true);
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
      toast.success(t('loginSuccess'));

      // Chỉ cho phép redirect nội bộ (bắt đầu bằng /) để tránh open redirect
      const safeRedirect =
        redirectTo && redirectTo.startsWith('/') ? redirectTo : null;
      router.push(safeRedirect ?? ROLE_DASHBOARD_PATH[user.role]);
      router.refresh();
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Đăng ký tài khoản Candidate hoặc Recruiter.
 * Không chuyển trang ngay mà để RegisterForm chuyển sang bước nhập mã xác thực 6 số.
 */
export function useRegister() {
  const t = useTranslations('auth');

  return useMutation({
    mutationFn: async (values: RegisterFormValues) => {
      const res = await apiClient.post<
        ApiResponse<{ id: string; email: string; role: Role }>
      >('/auth/register', {
        email: values.email,
        password: values.password,
        role: values.role,
      });
      return res.data.data;
    },
    onSuccess: () => {
      toast.success(t('registerSuccess'));
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Xác thực email bằng cặp { email, code } (mã 6 số).
 */
export function useVerifyEmail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (values: VerifyEmailFormValues) => {
      const res = await apiClient.post<ApiResponse<{ message: string }>>(
        '/auth/verify-email',
        values,
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
    },
  });
}

/**
 * Gửi lại mã xác thực 6 số tới email đã đăng ký.
 */
export function useResendVerifyEmail() {
  const t = useTranslations('auth');

  return useMutation({
    mutationFn: async (email: string) => {
      const res = await apiClient.post<ApiResponse<{ message: string }>>(
        '/auth/resend-verify-email',
        { email },
      );
      return res.data.data;
    },
    onSuccess: () => {
      toast.success(t('resendSuccess'));
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Gửi yêu cầu đặt lại mật khẩu tới email.
 */
export function useForgotPassword() {
  const t = useTranslations('auth');

  return useMutation({
    mutationFn: async (values: ForgotPasswordFormValues) => {
      const res = await apiClient.post<ApiResponse<{ message: string }>>(
        '/auth/forgot-password',
        values,
      );
      return res.data.data;
    },
    onSuccess: () => {
      toast.success(t('forgotSuccess'));
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Đặt lại mật khẩu mới bằng token.
 */
export function useResetPassword() {
  const router = useRouter();
  const t = useTranslations('auth');

  return useMutation({
    mutationFn: async (values: ResetPasswordFormValues) => {
      const res = await apiClient.post<ApiResponse<{ message: string }>>(
        '/auth/reset-password',
        {
          token: values.token,
          newPassword: values.newPassword,
        },
      );
      return res.data.data;
    },
    onSuccess: () => {
      toast.success(t('resetSuccess'));
      router.push('/login');
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Đổi mật khẩu khi đang đăng nhập.
 */
export function useChangePassword() {
  const queryClient = useQueryClient();
  const t = useTranslations('auth');

  return useMutation({
    mutationFn: async (values: ChangePasswordFormValues) => {
      const res = await apiClient.put<ApiResponse<{ message: string }>>(
        '/auth/change-password',
        {
          oldPassword: values.oldPassword,
          newPassword: values.newPassword,
        },
      );
      return res.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.auth.me });
      toast.success(t('changePasswordSuccess'));
    },
    onError: (error) => {
      toast.error(getErrorMessage(error));
    },
  });
}

/**
 * Đăng xuất: gọi BFF xóa httpOnly cookie + blacklist token, dọn Zustand & React Query cache và chuyển về /login.
 */
export function useLogout() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const t = useTranslations('auth');
  const clearUser = useAuthStore((s) => s.clearUser);

  return useMutation({
    mutationFn: async () => {
      await apiClient.post('/auth/logout');
    },
    onSuccess: () => {
      clearUser();
      queryClient.clear();
      toast.success(t('logoutSuccess'));
      router.push('/login');
      router.refresh();
    },
    onError: () => {
      // Kể cả khi backend báo lỗi token hết hạn vẫn dọn state phía client để user đăng nhập lại
      clearUser();
      queryClient.clear();
      router.push('/login');
      router.refresh();
    },
  });
}
