import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { PrismaService } from '../../infrastructure/prisma/prisma.service';
import { QueryNotificationDto } from './dto/query-notification.dto';

/**
 * Service quản lý thông báo người dùng (tạo nội bộ từ các module khác, liệt kê và đánh dấu đã đọc).
 */
@Injectable()
export class NotificationService {
  constructor(private readonly prisma: PrismaService) {}

  /** Tạo một thông báo mới cho user chỉ định. */
  async create(userId: string, title: string, content: string) {
    return this.prisma.notification.create({
      data: {
        userId,
        title,
        content,
      },
    });
  }

  async createMany(
    items: Array<{ userId: string; title: string; content: string }>,
  ) {
    if (items.length === 0) return { count: 0 };
    return this.prisma.notification.createMany({
      data: items,
    });
  }

  async findMyNotifications(userId: string, query: QueryNotificationDto) {
    const page = query.page ?? 1;
    const limit = query.limit ?? 10;
    const skip = (page - 1) * limit;

    const where = { userId };

    const [items, total, unreadCount] = await this.prisma.$transaction([
      this.prisma.notification.findMany({
        where,
        skip,
        take: limit,
        orderBy: { createdAt: 'desc' },
      }),
      this.prisma.notification.count({ where }),
      this.prisma.notification.count({ where: { userId, isRead: false } }),
    ]);

    return {
      items,
      meta: {
        total,
        unreadCount,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /** Đánh dấu một thông báo là đã đọc; ném 403 nếu thông báo thuộc về user khác. */
  async markAsRead(userId: string, id: string) {
    const notification = await this.prisma.notification.findUnique({
      where: { id },
    });

    if (!notification) {
      throw new NotFoundException('Notification not found');
    }

    if (notification.userId !== userId) {
      throw new ForbiddenException(
        'You do not have permission to access this notification',
      );
    }

    return this.prisma.notification.update({
      where: { id },
      data: { isRead: true },
    });
  }

  /** Đánh dấu tất cả thông báo chưa đọc của user hiện tại thành đã đọc. */
  async markAllAsRead(userId: string) {
    const result = await this.prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true },
    });

    return { updatedCount: result.count };
  }
}
