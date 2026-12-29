import viMessages from '@/messages/vi.json';
import enMessages from '@/messages/en.json';

type LocaleCode = 'vi' | 'en';

/**
 * Đọc locale hiện tại từ cookie `NEXT_LOCALE` phía trình duyệt (mặc định `'vi'`).
 */
export function getClientLocale(): LocaleCode {
  if (typeof document === 'undefined') return 'vi';
  const match = document.cookie
    .split('; ')
    .find((row) => row.startsWith('NEXT_LOCALE='));
  const val = match?.split('=')[1];
  return val === 'en' ? 'en' : 'vi';
}

/**
 * Chuẩn hóa thông báo lỗi từ Backend / mạng / HTTP status thành thông báo thân thiện theo ngôn ngữ hiện tại.
 * - Ưu tiên map lỗi mạng, timeout, 401/403/404/409/429/502 AI sang key `errors.*`.
 * - Khi đang dùng tiếng Anh (`en`), các message phổ biến từ backend được dịch tương ứng.
 */
export function mapFriendlyError(
  rawMessage?: string,
  statusCode?: number,
  axiosCode?: string,
): string {
  const locale = getClientLocale();
  const dict = locale === 'en' ? enMessages.errors : viMessages.errors;

  if (
    axiosCode === 'ECONNABORTED' ||
    rawMessage?.toLowerCase().includes('timeout')
  ) {
    return dict.timeout;
  }

  if (
    axiosCode === 'ERR_NETWORK' ||
    rawMessage?.toLowerCase().includes('network error')
  ) {
    return dict.network;
  }

  const lower = (rawMessage ?? '').toLowerCase();

  if (statusCode === 429) return dict.tooManyRequests;
  if (statusCode === 403 && lower.includes('locked')) return dict.accountLocked;
  if (statusCode === 403) return dict.forbidden;

  if (statusCode === 502 || statusCode === 503 || statusCode === 504) {
    if (lower.includes('ai') || lower.includes('ollama')) {
      return dict.aiUnavailable;
    }
  }

  if (
    lower.includes('already applied') ||
    lower.includes('đã ứng tuyển')
  ) {
    return dict.alreadyApplied;
  }
  if (
    lower.includes('invalid credentials') ||
    lower.includes('invalid email or password') ||
    lower.includes('email hoặc mật khẩu không')
  ) {
    return dict.invalidCredentials;
  }
  if (
    lower.includes('account is locked') ||
    lower.includes('tài khoản đã bị khóa')
  ) {
    return dict.accountLocked;
  }
  if (
    lower.includes('ai service unavailable') ||
    lower.includes('ai returned invalid json')
  ) {
    return dict.aiUnavailable;
  }
  if (
    lower.includes('invalid verification') ||
    lower.includes('mã xác thực không đúng')
  ) {
    return dict.invalidVerifyCode;
  }
  if (statusCode === 401) return dict.sessionExpired;
  if (statusCode === 404 && locale === 'en') return dict.notFound;

  if (rawMessage && rawMessage.trim().length > 0) {
    return rawMessage;
  }

  return dict.unknown;
}
