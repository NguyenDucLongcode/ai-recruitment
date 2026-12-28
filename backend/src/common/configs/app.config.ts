/**
 * Cấu hình chung của ứng dụng đọc từ biến môi trường (cổng chạy và môi trường NODE_ENV).
 */
export function appConfig() {
  return {
    port: Number(process.env.PORT) || 8080,
    nodeEnv: process.env.NODE_ENV || 'development',
  };
}
