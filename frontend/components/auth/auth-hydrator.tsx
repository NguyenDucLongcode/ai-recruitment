'use client';

import { useEffect, useRef } from 'react';
import axios from 'axios';
import { apiClient } from '@/lib/client/api-client';
import { useAuthStore } from '@/lib/stores/auth-store';
import type { ApiResponse, User } from '@/lib/types/api';

/**
 * Component khôi phục phiên đăng nhập khi tải lại trang (F5):
 * - Vì Access Token chỉ lưu trong RAM (Zustand), khi reload trang accessToken sẽ về null.
 * - AuthHydrator sẽ gọi POST /api/bff/auth/refresh (trình duyệt tự gửi httpOnly cookie refresh_token).
 * - Nếu refresh thành công: lưu accessToken mới vào RAM và gọi GET /api/bff/auth/me để nạp user.
 * - Nếu thất bại (chưa đăng nhập hoặc cookie hết hạn): dọn state, đánh dấu isHydrated=true và KHÔNG toast lỗi.
 */
export function AuthHydrator() {
  const accessToken = useAuthStore((s) => s.accessToken);
  const user = useAuthStore((s) => s.user);
  const setAccessToken = useAuthStore((s) => s.setAccessToken);
  const setUser = useAuthStore((s) => s.setUser);
  const clearUser = useAuthStore((s) => s.clearUser);
  const setHydrated = useAuthStore((s) => s.setHydrated);
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;

    const hydrate = async () => {
      try {
        let token = accessToken;

        // Chỉ gọi refresh nếu trong RAM chưa có accessToken (trường hợp F5 / mở tab mới)
        if (!token) {
          const refreshRes = await axios.post<
            ApiResponse<{ accessToken: string }>
          >('/api/bff/auth/refresh', {}, { withCredentials: true });
          token = refreshRes.data?.data?.accessToken ?? null;

          if (!token) {
            clearUser();
            return;
          }
          setAccessToken(token);
        }

        // Sau khi có accessToken trong RAM, lấy thông tin user nếu store chưa có
        if (!user) {
          const meRes = await apiClient.get<ApiResponse<User>>('/auth/me');
          if (meRes.data?.data) {
            setUser(meRes.data.data);
          }
        }
      } catch {
        // Khách chưa đăng nhập hoặc phiên hết hạn -> giữ trạng thái sạch, không hiển thị toast lỗi
        clearUser();
      } finally {
        // Chỉ sau bước này các layout mới biết chắc chắn trạng thái đăng nhập của người dùng
        setHydrated(true);
      }
    };

    void hydrate();
  }, [accessToken, user, setAccessToken, setUser, clearUser, setHydrated]);

  return null;
}
