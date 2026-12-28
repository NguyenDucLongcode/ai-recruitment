import { SetMetadata } from '@nestjs/common';
import { Role } from '../../generated/prisma/enums';

/** Metadata key lưu danh sách vai trò được phép truy cập route. */
export const ROLES_KEY = 'roles';

/** Decorator gắn metadata phân quyền theo vai trò cho controller hoặc handler. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);
