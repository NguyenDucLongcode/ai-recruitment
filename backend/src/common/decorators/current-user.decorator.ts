import { createParamDecorator, ExecutionContext } from '@nestjs/common';
import { Role } from '../../generated/prisma/enums';

export interface CurrentUserPayload {
  userId: string;
  email: string;
  role: Role;
  jti?: string;
  exp?: number;
}

export const CurrentUser = createParamDecorator(
  (data: keyof CurrentUserPayload | undefined, ctx: ExecutionContext) => {
    const request = ctx.switchToHttp().getRequest<{ user?: CurrentUserPayload }>();
    const user = request.user;
    return data ? user?.[data] : user;
  },
);
