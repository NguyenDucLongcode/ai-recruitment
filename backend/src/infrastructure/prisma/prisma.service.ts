import { Injectable, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../../generated/prisma/client';

/**
 * Service quản lý kết nối PostgreSQL qua Prisma 7 driver adapter (@prisma/adapter-pg).
 */
@Injectable()
export class PrismaService
  extends PrismaClient
  implements OnModuleInit, OnModuleDestroy
{
  constructor() {
    // Prisma 7 yêu cầu truyền driver adapter trực tiếp vào constructor thay vì đọc URL trong schema
    const adapter = new PrismaPg({
      connectionString: process.env.DATABASE_URL,
    });
    super({ adapter });
  }

  /** Kết nối database ngay khi module khởi tạo. */
  async onModuleInit() {
    await this.$connect();
  }

  /** Đóng pool kết nối database khi ứng dụng tắt. */
  async onModuleDestroy() {
    await this.$disconnect();
  }
}
