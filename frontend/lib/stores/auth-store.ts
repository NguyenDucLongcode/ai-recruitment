import { create } from 'zustand';
import type { User } from '@/lib/types/api';

interface AuthState {
  user: User | null;
  /**
   * Access Token chỉ lưu trong RAM (Zustand memory), tuyệt đối KHÔNG dùng persist / localStorage / cookie.
   * Khi người dùng F5 (reload trang), accessToken sẽ mất theo chủ đích và được AuthHydrator
   * tự động khôi phục thông qua httpOnly cookie refresh_token.
   */
  accessToken: string | null;
  isHydrated: boolean;
  setUser: (user: User | null) => void;
  setAccessToken: (accessToken: string | null) => void;
  clearUser: () => void;
  setHydrated: (hydrated: boolean) => void;
}

/**
 * Zustand store quản lý phiên đăng nhập trên RAM phía Client (không persist).
 */
export const useAuthStore = create<AuthState>((set) => ({
  user: null,
  accessToken: null,
  isHydrated: false,
  setUser: (user) => set({ user }),
  setAccessToken: (accessToken) => set({ accessToken }),
  // Khi đăng xuất hoặc phiên hết hạn, xóa đồng thời cả user lẫn accessToken trong RAM
  clearUser: () => set({ user: null, accessToken: null }),
  setHydrated: (isHydrated) => set({ isHydrated }),
}));
