import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from '../../generated/prisma/enums';

/** Thông tin người dùng được gắn vào request sau khi JwtStrategy xác thực thành công. */
export interface CurrentUserPayload {
  userId: string;
  email: string;
  role: Role;
  jti?: string;
  exp?: number;
}

/**
 * Decorator trích xuất thông tin user hiện tại (hoặc một trường cụ thể) từ request.user.
 */
export const CurrentUser = createParamDecorator(
  (data: keyof CurrentUserPayload | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user?: CurrentUserPayload }>();
    const user = request.user;
    return data ? user?.[data] : user;
  },
);
